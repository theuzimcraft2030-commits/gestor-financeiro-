/* Gestor do Casal · API (Cloudflare Pages Functions + D1)
   O servidor nunca vê dados abertos: recebe o cofre já criptografado no aparelho.
   Guarda só: chave do casal embrulhada pela senha de cada um, hash da prova de senha, sessões e o cofre cifrado. */
const CHUNK = 700000, SESSION_H = 12, MAX_FAILS = 5, LOCK_MIN = 15, MAX_VAULT = 40e6;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const authHash = a => sha("gestor-casal:auth:" + a);
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const now = () => Date.now();
const eq = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const J = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});
const E = (msg, status = 400, extra = {}) => J({error: msg, ...extra}, status);
const USERS = ["u1", "u2"], SLOT_IDS = ["u1", "u2", "rec"];
const isHex = (s, n) => typeof s === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(s);
const isB64 = (s, max = 4096) => typeof s === "string" && s.length > 0 && s.length <= max && /^[A-Za-z0-9+/=]+$/.test(s);

let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS slots (id TEXT PRIMARY KEY, nome TEXT, salt TEXT NOT NULL, iter INTEGER NOT NULL, ah TEXT NOT NULL, iv TEXT NOT NULL, ct TEXT NOT NULL, temp INTEGER NOT NULL DEFAULT 0, updated_at INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS vault (id INTEGER PRIMARY KEY CHECK (id = 1), rev INTEGER NOT NULL, n INTEGER NOT NULL, size INTEGER NOT NULL, by TEXT, at INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS chunks (rev INTEGER NOT NULL, i INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (rev, i))"),
    db.prepare("CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS fails (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)"),
  ]);
  ready = true;
}
const getVault = db => db.prepare("SELECT rev, n, size, by, at FROM vault WHERE id = 1").first();
async function readData(db, v) {
  const rs = await db.prepare("SELECT data FROM chunks WHERE rev = ? ORDER BY i").bind(v.rev).all();
  return rs.results.map(r => r.data).join("");
}
function chunkStmts(db, rev, data) {
  const out = []; for (let i = 0, k = 0; i < data.length; i += CHUNK, k++) out.push(db.prepare("INSERT INTO chunks (rev, i, data) VALUES (?, ?, ?)").bind(rev, k, data.slice(i, i + CHUNK)));
  return out;
}
function validSlot(s, needAuth = true) {
  return s && isB64(s.salt, 64) && Number.isInteger(s.iter) && s.iter >= 100000 && s.iter <= 5e6 && isB64(s.iv, 64) && isB64(s.ct, 512) && (!needAuth || isHex(s.auth, 64) || isHex(s.ah, 64));
}
const validData = d => typeof d === "string" && d.length > 10 && d.length <= MAX_VAULT && /^[A-Za-z0-9+/=:.{}",a-z]+$/i.test(d.slice(0, 200));
async function slotRow(s, id) { return {id, nome: String(s.nome || "").slice(0, 40), salt: s.salt, iter: s.iter, ah: s.ah && !s.auth ? s.ah : await authHash(s.auth), iv: s.iv, ct: s.ct, temp: s.temp ? 1 : 0}; }
const putSlot = (db, r) => db.prepare("INSERT INTO slots (id, nome, salt, iter, ah, iv, ct, temp, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(id) DO UPDATE SET nome = COALESCE(NULLIF(?2, ''), slots.nome), salt = ?3, iter = ?4, ah = ?5, iv = ?6, ct = ?7, temp = ?8, updated_at = ?9")
  .bind(r.id, r.nome, r.salt, r.iter, r.ah, r.iv, r.ct, r.temp, now());

/* limite de tentativas: 5 erros bloqueiam por 15 minutos */
async function checkLock(db, k) { const f = await db.prepare("SELECT n, until FROM fails WHERE k = ?").bind(k).first(); return f && f.until > now() ? Math.ceil((f.until - now()) / 60000) : 0; }
async function fail(db, k) {
  const f = await db.prepare("SELECT n FROM fails WHERE k = ?").bind(k).first(), n = (f ? f.n : 0) + 1;
  await db.prepare("INSERT INTO fails (k, n, until) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET n = ?2, until = ?3").bind(k, n >= MAX_FAILS ? 0 : n, n >= MAX_FAILS ? now() + LOCK_MIN * 60000 : 0).run();
}
async function newSession(db, uid) {
  const token = rand(32); await db.batch([db.prepare("DELETE FROM sessions WHERE exp < ?").bind(now()), db.prepare("INSERT INTO sessions (h, uid, exp) VALUES (?, ?, ?)").bind(await sha(token), uid, now() + SESSION_H * 3600e3)]);
  return token;
}
async function who(db, req) {
  const m = (req.headers.get("authorization") || "").match(/^Bearer ([0-9a-f]{64})$/); if (!m) return null;
  const s = await db.prepare("SELECT uid, exp FROM sessions WHERE h = ?").bind(await sha(m[1])).first();
  return s && s.exp > now() ? s.uid : null;
}
const pubSlot = s => ({id: s.id, nome: s.nome, salt: s.salt, iter: s.iter, temp: !!s.temp});

export async function onRequest({request, env, params}) {
  const db = env.DB;
  if (!db) return E("Banco de dados não ligado. No painel da Cloudflare, adicione o D1 com o nome DB nas configurações do projeto.", 503, {code: "no_db"});
  const path = (params.path || []).join("/"), method = request.method;
  if (method !== "GET" && method !== "POST" && method !== "PUT") return E("Método não permitido", 405);
  if (method !== "GET") { const o = request.headers.get("origin"); if (o && o !== new URL(request.url).origin) return E("Origem não permitida", 403); }
  try {
    await init(db);
    const body = method === "GET" ? {} : await request.json().catch(() => ({}));

    if (path === "hello" && method === "GET") {
      const v = await getVault(db), rs = (await db.prepare("SELECT id, nome, salt, iter, temp FROM slots").all()).results;
      return J({exists: !!v, users: rs.filter(s => USERS.includes(s.id)).map(pubSlot), rec: rs.filter(s => s.id === "rec").map(pubSlot)[0] || null});
    }
    if (path === "setup" && method === "POST") {
      if (await getVault(db)) return E("O cofre já foi criado.", 409);
      const sl = body.slots || {}; if (!SLOT_IDS.every(k => validSlot(sl[k]))) return E("Dados de criação inválidos.");
      if (!validData(body.data)) return E("Cofre inválido.");
      const rows = await Promise.all(SLOT_IDS.map(k => slotRow(sl[k], k)));
      await db.batch([...rows.map(r => putSlot(db, r)), ...chunkStmts(db, 1, body.data), db.prepare("INSERT INTO vault (id, rev, n, size, by, at) VALUES (1, 1, ?, ?, 'u1', ?)").bind(Math.ceil(body.data.length / CHUNK), body.data.length, now())]);
      const uid = USERS.includes(body.as) ? body.as : "u1";
      return J({ok: true, token: await newSession(db, uid), rev: 1});
    }
    if (path === "login" && method === "POST") {
      const id = body.who; if (!USERS.includes(id) || !isHex(body.auth, 64)) return E("Dados inválidos.");
      const k = "login:" + id, wait = await checkLock(db, k); if (wait) return E(`Muitas tentativas. Tente de novo em ${wait} minuto(s).`, 429);
      const s = await db.prepare("SELECT * FROM slots WHERE id = ?").bind(id).first();
      if (!s || !eq(s.ah, await authHash(body.auth))) { await fail(db, k); return E("Senha incorreta.", 401); }
      await db.prepare("DELETE FROM fails WHERE k = ?").bind(k).run();
      const v = await getVault(db);
      return J({token: await newSession(db, id), uid: id, slot: {iv: s.iv, ct: s.ct, temp: !!s.temp}, rev: v.rev, by: v.by, at: v.at, data: await readData(db, v)});
    }
    if (path === "recover" && method === "POST") {
      const id = body.who; if (!USERS.includes(id) || !isHex(body.auth, 64) || !validSlot(body.slot)) return E("Dados inválidos.");
      const k = "recover", wait = await checkLock(db, k); if (wait) return E(`Muitas tentativas. Tente de novo em ${wait} minuto(s).`, 429);
      const r = await db.prepare("SELECT ah FROM slots WHERE id = 'rec'").first();
      if (!r || !eq(r.ah, await authHash(body.auth))) { await fail(db, k); return E("Código de recuperação incorreto.", 401); }
      await db.prepare("DELETE FROM fails WHERE k = ?").bind(k).run();
      await putSlot(db, await slotRow({...body.slot, temp: false, nome: ""}, id)).run();
      await db.prepare("DELETE FROM sessions WHERE uid = ?").bind(id).run();
      return J({ok: true});
    }
    if (path === "recover-wrap" && method === "POST") { // devolve a chave embrulhada pelo código (inútil sem o código)
      const k = "recover", wait = await checkLock(db, k); if (wait) return E(`Muitas tentativas. Tente de novo em ${wait} minuto(s).`, 429);
      if (!isHex(body.auth, 64)) return E("Dados inválidos.");
      const r = await db.prepare("SELECT ah, iv, ct FROM slots WHERE id = 'rec'").first();
      if (!r || !eq(r.ah, await authHash(body.auth))) { await fail(db, k); return E("Código de recuperação incorreto.", 401); }
      return J({iv: r.iv, ct: r.ct});
    }

    /* daqui para baixo só com sessão */
    const uid = await who(db, request); if (!uid) return E("Sessão expirada. Entre de novo.", 401, {code: "auth"});
    if (path === "rev" && method === "GET") { const v = await getVault(db); return J({rev: v.rev, by: v.by, at: v.at}); }
    if (path === "vault" && method === "GET") { const v = await getVault(db); return J({rev: v.rev, by: v.by, at: v.at, data: await readData(db, v)}); }
    if (path === "vault" && method === "PUT") {
      if (!Number.isInteger(body.base) || !validData(body.data)) return E("Dados inválidos.");
      const v = await getVault(db); if (v.rev !== body.base) return E("Outra pessoa salvou antes.", 409, {rev: v.rev});
      const nr = v.rev + 1;
      try {
        await db.batch([...chunkStmts(db, nr, body.data), db.prepare("UPDATE vault SET rev = ?1, n = ?2, size = ?3, by = ?4, at = ?5 WHERE id = 1 AND rev = ?6").bind(nr, Math.ceil(body.data.length / CHUNK), body.data.length, uid, now(), v.rev), db.prepare("DELETE FROM chunks WHERE rev < ?").bind(nr - 1)]);
      } catch (e) { if (/UNIQUE|constraint/i.test(String(e))) return E("Outra pessoa salvou antes.", 409, {rev: (await getVault(db)).rev}); throw e; }
      return J({rev: nr});
    }
    if (path === "slot" && method === "PUT") { // trocar a própria senha, dar senha provisória ao outro, novo código de recuperação
      const id = body.id; if (!SLOT_IDS.includes(id) || !validSlot(body.slot)) return E("Dados inválidos.");
      const temp = id === uid ? false : id === "rec" ? false : true;
      await putSlot(db, await slotRow({...body.slot, temp}, id)).run();
      if (id !== uid && id !== "rec") await db.prepare("DELETE FROM sessions WHERE uid = ?").bind(id).run();
      return J({ok: true, temp});
    }
    if (path === "name" && method === "PUT") {
      if (!USERS.includes(body.id)) return E("Dados inválidos.");
      await db.prepare("UPDATE slots SET nome = ? WHERE id = ?").bind(String(body.nome || "").slice(0, 40), body.id).run(); return J({ok: true});
    }
    if (path === "backup" && method === "GET") { // cofre completo (continua criptografado) para backup
      const v = await getVault(db), rs = (await db.prepare("SELECT id, nome, salt, iter, ah, iv, ct FROM slots").all()).results;
      return J({v: 5, app: "gestor-casal", rev: v.rev, slots: Object.fromEntries(rs.map(s => [s.id, {nome: s.nome, salt: s.salt, iter: s.iter, ah: s.ah, iv: s.iv, ct: s.ct}])), data: await readData(db, v)});
    }
    if (path === "logout" && method === "POST") { const m = (request.headers.get("authorization") || "").slice(7); await db.prepare("DELETE FROM sessions WHERE h = ?").bind(await sha(m)).run(); return J({ok: true}); }
    return E("Não encontrado", 404);
  } catch (e) { console.error(e); return E("Erro no servidor. Tente de novo.", 500); }
}
