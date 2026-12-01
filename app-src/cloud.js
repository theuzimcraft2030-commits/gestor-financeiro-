/* ============================================================
   Versão na nuvem (Cloudflare): login no servidor, cofre sincronizado
   entre os dois aparelhos e backup no Google Drive.
   O servidor só recebe dados já criptografados neste aparelho.
   ============================================================ */
const C = {token: null, rev: 0, hello: null, q: Promise.resolve(), sync: "ok", lastPoll: 0, incoming: null, importData: null};
const hexs = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function api(path, o = {}) {
  let r;
  try { r = await fetch("/api/" + path, {method: o.method || "GET", headers: {"content-type": "application/json", ...(C.token ? {authorization: "Bearer " + C.token} : {})}, body: o.body ? JSON.stringify(o.body) : undefined, cache: "no-store"}); }
  catch { const e = new Error("Sem conexão com a internet."); e.offline = true; throw e; }
  const j = await r.json().catch(() => ({error: "Resposta inválida do servidor."}));
  if (!r.ok) { const e = Object.assign(new Error(j.error || "Erro " + r.status), {status: r.status, data: j}); if (r.status === 401 && j.code === "auth" && S.d) { lock(); toast("Sessão expirada. Entre de novo."); } throw e; }
  return j;
}
/* da senha saem duas coisas: a chave que abre a chave do casal (fica no aparelho) e uma prova de senha (vai ao servidor) */
async function derive(pw, saltB64, iter = KDF_ITER) {
  const base = await crypto.subtle.importKey("raw", te.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({name: "PBKDF2", salt: unb64(saltB64), iterations: iter, hash: "SHA-256"}, base, 512));
  const kek = await crypto.subtle.importKey("raw", bits.slice(0, 32), {name: "AES-GCM"}, false, ["encrypt", "decrypt"]);
  return {kek, auth: hexs(bits.slice(32))};
}
async function makeSlot(raw, pw, nome, temp) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16))), {kek, auth} = await derive(pw, salt), box = await aesEnc(kek, raw);
  return {nome: nome || "", salt, iter: KDF_ITER, auth, iv: box.iv, ct: box.ct, temp: !!temp};
}
const normCode = c => String(c || "").replace(/[-\s]/g, "").toUpperCase();
const gz = async (bytes, mode) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(mode === "c" ? new CompressionStream("gzip") : new DecompressionStream("gzip"))).arrayBuffer());
async function sealData(hk, data) { const box = await aesEnc(hk, await gz(te.encode(JSON.stringify(data)), "c")); return JSON.stringify({z: 1, ...box}); }
async function openData(hk, str) { const o = JSON.parse(str); let b = await aesDec(hk, o); if (o.z) b = await gz(b, "d"); return JSON.parse(td.decode(b)); }

/* ---------- gravação com controle de versão ---------- */
function setSync(s) { C.sync = s; const el = $("#syncst"); if (el) el.outerHTML = syncBadge(); }
const syncBadge = () => { const m = {ok: ["check", "good", "Sincronizado"], saving: ["sync", "", "Salvando…"], offline: ["alert", "warn", "Sem internet, tentando de novo"], erro: ["alert", "bad", "Erro ao salvar"]}[C.sync] || ["check", "good", ""]; return `<div id="syncst" class="tiny ${m[1]}" style="display:flex;align-items:center;gap:6px">${icon(m[0])} ${m[2]}</div>`; };
async function persist(fn, txt) {
  if (S.demo || !S.hk) return;
  C.q = C.q.then(() => pushSave(fn, txt, 0)).catch(e => console.error(e));
  return C.q;
}
async function pushSave(fn, txt, tries) {
  setSync("saving");
  try {
    const data = await sealData(S.hk, S.d), r = await api("vault", {method: "PUT", body: {base: C.rev, data}});
    C.rev = r.rev; C.dirty = false; setSync("ok"); driveMaybe();
  } catch (e) {
    if (e.status === 409) { // a outra pessoa salvou antes: pega a versão dela e reaplica a mudança
      const v = await api("vault"), fresh = migrate(await openData(S.hk, v.data)); C.rev = v.rev;
      if (fn && tries < 4) { const ev = S.d.log[0]; fn(fresh); if (ev) fresh.log.unshift(ev); S.d = fresh; softRender(); return pushSave(fn, txt, tries + 1); }
      S.d = fresh; softRender(); setSync("ok"); toast(`${userName(S.d, v.by)} mudou algo ao mesmo tempo. Mostrando a versão mais nova.`); return;
    }
    if (e.offline || e.status >= 500) { C.dirty = true; setSync("offline"); return; }
    setSync("erro"); toast(e.message, {bad: true});
  }
}
function softRender() { const ae = document.activeElement; if ($(".modal-bg") || (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName))) { C.needRender = true; return; } render(); }
/* busca mudanças da outra pessoa a cada poucos segundos */
async function poll() {
  if (!S.d || S.demo || !C.token || document.visibilityState !== "visible") return;
  try {
    if (C.dirty) { await persist(null); return; }
    const r = await api("rev");
    if (r.rev > C.rev) {
      const v = await api("vault"); if (v.rev <= C.rev) return;
      S.d = migrate(await openData(S.hk, v.data)); C.rev = v.rev; softRender();
      if (v.by && v.by !== S.me) { const l = S.d.log.find(x => x.u === v.by); toast(`${userName(S.d, v.by)}: ${l ? l.txt : "atualizou os dados"}`); }
    } else if (C.needRender && !$(".modal-bg")) { C.needRender = false; render(); }
    if (C.sync === "offline") setSync("ok");
  } catch (e) { if (e.offline) setSync("offline"); }
}
setInterval(poll, 5000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") poll(); });
const _lock = lock;
lock = function () { if (C.token) api("logout", {method: "POST"}).catch(() => {}); C.token = null; C.rev = 0; C.hello = null; _lock(); };
V.sideExtra = () => `<div class="me" style="flex-direction:column;align-items:stretch;gap:6px">${syncBadge()}${driveSideBadge()}${installBtn("small ghost")}</div>`;


/* ---------- app no celular (PWA) ---------- */
const PWA = {prompt: null, installed: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true};
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
if ("serviceWorker" in navigator && window.isSecureContext) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
addEventListener("beforeinstallprompt", e => { e.preventDefault(); PWA.prompt = e; softRender(); });
addEventListener("appinstalled", () => { PWA.installed = true; PWA.prompt = null; closeModal(); toast("Pronto! O Gestor do Casal está na tela inicial."); softRender(); });
function installBtn(extra = "") { return PWA.installed ? "" : `<button class="btn ${extra}" data-act="pwa-install" style="justify-content:flex-start">${icon("download")} Instalar no celular</button>`; }
ACT["pwa-install"] = async () => {
  if (PWA.prompt) { const p = PWA.prompt; PWA.prompt = null; p.prompt(); try { const r = await p.userChoice; if (r.outcome !== "accepted") toast("Instalação cancelada. Dá para instalar depois pelo mesmo botão."); } catch (e) {} softRender(); return; }
  const steps = IS_IOS
    ? [`Abra este site no <b>Safari</b> (no iPhone a instalação só funciona por ele).`, `Toque no botão <b>Compartilhar</b> (o quadrado com a seta para cima), na barra de baixo.`, `Role e toque em <b>Adicionar à Tela de Início</b>.`, `Toque em <b>Adicionar</b>. O ícone do coração aparece junto dos seus apps.`]
    : [`Abra este site no <b>Chrome</b>.`, `Toque nos <b>três pontinhos</b> no canto de cima.`, `Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.`, `Confirme em <b>Instalar</b>. O ícone do coração aparece junto dos seus apps.`];
  openModal(`${mhead("Instalar no celular")}<p class="muted small" style="margin-top:0">O app abre em tela cheia, sem barra do navegador, direto no login de vocês.</p>
    <ol class="small" style="padding-left:20px;line-height:1.7">${steps.map(t => `<li>${t}</li>`).join("")}</ol>
    <div class="note tiny">${icon("shield")} Os dados continuam criptografados e sincronizados entre os dois celulares. O app instalado é o mesmo site, só que com ícone próprio.</div>
    <div class="foot"><button class="btn primary" data-act="close-modal">Entendi</button></div>`);
};

/* ---------- login, criação e recuperação ---------- */
async function loadHello() { try { C.hello = await api("hello"); } catch (e) { C.hello = {error: e.message, code: e.data && e.data.code}; } render(); }
V.login = () => {
  const brand = `<div class="logo" style="width:58px;height:58px;border-radius:19px">${icon("heart")}</div><h1 style="margin-top:16px">Gestor do <span class="grad">Casal</span></h1>`;
  if (!C.hello) { loadHello(); return `<div class="login">${brand}<p class="sub">Conectando…</p></div>`; }
  const h = C.hello;
  if (h.error) return `<div class="login">${brand}<div class="card glass"><div class="note warn">${esc(h.error)}</div><div class="btns" style="margin-top:12px"><button class="btn" data-act="hello-retry">${icon("sync")} Tentar de novo</button></div></div></div>`;
  if (!h.exists) return `<div class="login">${brand}<p class="sub">Primeiro acesso: crie o cofre do casal. Tudo é criptografado no aparelho antes de ir para a nuvem. Nem a Cloudflare nem ninguém consegue ler sem a senha de um de vocês.</p>
    <div class="card glass"><form data-form="c-create"><div class="form2">
      <label class="f">Seu nome<input id="n1" placeholder="Matheus" required value="${esc(C.importData ? C.importData.users[0].nome : "")}"></label><label class="f">Nome dela<input id="n2" required value="${esc(C.importData ? C.importData.users[1].nome : "")}"></label></div>
      <label class="f">Sua senha<input type="password" id="p1" autocomplete="new-password" required></label>
      <label class="f">Repita sua senha<input type="password" id="p2" autocomplete="new-password" required></label>
      <label class="f">Senha provisória para ela<input type="password" id="p3" autocomplete="off" required><span class="tiny muted">No primeiro acesso ela troca por uma senha só dela.</span></label>
      ${C.importData ? `<div class="note" style="margin-bottom:12px">${icon("check")} Dados do HTML de teste prontos: ${C.importData.txs.length} lançamentos, ${C.importData.contas.length} contas, ${C.importData.fixas.length} contas fixas.</div>` : ""}
      <button class="btn primary" style="width:100%">${icon("shield")} Criar nosso cofre</button></form>
      <div id="err" class="bad small" style="margin-top:10px;min-height:18px"></div></div>
    <div class="btns" style="margin-top:14px">${installBtn()}<label class="btn" style="flex:1">${icon("upload")} Trazer dados do HTML de teste ou de um backup<input type="file" accept=".gfcasal,.json" hidden data-chg="c-import"></label></div></div>`;
  const sel = S.loginWho || (h.users[0] || {}).id;
  return `<div class="login">${brand}<p class="sub">Escolha quem está entrando. Cada um tem a própria senha.</p><div class="card glass">
    <div class="who">${h.users.map(u => `<button data-act="who" data-v="${u.id}" class="${u.id === sel ? "on" : ""}">${avatar(u.nome || u.id, UCOL[u.id])}${esc(u.nome || u.id)}${u.temp ? `<span class="tiny muted">primeiro acesso</span>` : ""}</button>`).join("")}</div>
    <form data-form="c-login"><label class="f">Senha<input type="password" id="pw" autocomplete="current-password" autofocus></label>
    <button class="btn primary" style="width:100%">${icon("lock")} Entrar</button></form>
    <div id="err" class="bad small" style="margin-top:10px;min-height:18px"></div>
    <button class="btn ghost small" data-act="recover" style="width:100%">Esqueci a senha (usar código de recuperação)</button></div>
    <div class="btns" style="margin-top:14px">${installBtn()}<button class="btn" data-act="demo" style="flex:1">${icon("eye")} Ver com dados de exemplo</button></div></div>`;
};
ACT["hello-retry"] = () => { C.hello = null; render(); };
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form]"); if (!f || !/^c-/.test(f.dataset.form)) return; e.preventDefault();
  const err = m => { const el = $("#err"); if (el) el.textContent = m; }, btn = f.querySelector("button.primary"); if (btn) btn.disabled = true;
  try {
    if (f.dataset.form === "c-create") {
      const n1 = $("#n1").value.trim(), n2 = $("#n2").value.trim(), p1 = $("#p1").value, p2 = $("#p2").value, p3 = $("#p3").value;
      if (!n1 || !n2) return err("Preencha os dois nomes.");
      const pr = pwProblem(p1); if (pr) return err("Sua senha: " + pr); if (p1 !== p2) return err("As senhas não conferem.");
      if (p3.length < 6) return err("A senha provisória dela precisa de pelo menos 6 caracteres."); if (p3 === p1) return err("Use uma senha provisória diferente da sua.");
      err("Criando o cofre…");
      const data = C.importData ? migrate(C.importData) : newData(n1, n2); data.users[0].nome = n1; data.users[1].nome = n2;
      data.log.unshift({t: new Date().toISOString(), u: "u1", txt: C.importData ? "Criou o cofre na nuvem com os dados do HTML de teste" : "Criou o cofre do casal"});
      const raw = crypto.getRandomValues(new Uint8Array(32)), hk = await importHK(raw), rec = recoveryCode();
      const slots = {u1: await makeSlot(raw, p1, n1, false), u2: await makeSlot(raw, p3, n2, true), rec: await makeSlot(raw, normCode(rec), "", false)};
      const r = await api("setup", {method: "POST", body: {slots, data: await sealData(hk, data)}});
      C.token = r.token; C.rev = r.rev; C.importData = null;
      Object.assign(S, {hk, _raw: raw, d: data, me: "u1", page: "inicio", demo: false, view: CASAL, lastSeen: Date.now(), undo: []}); render(); showRecovery(rec);
    }
    if (f.dataset.form === "c-login") {
      const h = C.hello, id = S.loginWho || h.users[0].id, slot = h.users.find(u => u.id === id); err("Abrindo…");
      const {kek, auth} = await derive($("#pw").value, slot.salt, slot.iter);
      let r; try { r = await api("login", {method: "POST", body: {who: id, auth}}); } catch (x) { await new Promise(z => setTimeout(z, 600)); return err(x.message); }
      const raw = await aesDec(kek, r.slot), hk = await importHK(raw);
      C.token = r.token; C.rev = r.rev;
      Object.assign(S, {hk, _raw: raw, d: migrate(await openData(hk, r.data)), me: id, page: "inicio", demo: false, view: CASAL, lastSeen: Date.now(), undo: []});
      render(); if (r.slot.temp) askNewPassword(id, true); else driveMaybe(true);
    }
  } catch (x) { console.error(x); err(x.message || "Não deu certo. Tente de novo."); }
  finally { if (btn) btn.disabled = false; }
});
/* trazer dados: arquivo do HTML de teste (.gfcasal v4) ou backup da nuvem (v5) */
CHG["c-import"] = async el => {
  const file = el.files[0]; if (!file) return; let v; try { v = JSON.parse(await file.text()); } catch { return toast("Arquivo inválido.", {bad: true}); }
  if (!v.slots || !v.data) return toast("Arquivo inválido.", {bad: true});
  const users = Object.entries(v.slots).filter(([k]) => k !== "rec");
  const m = openModal(`${mhead(v.v === 5 ? "Restaurar backup da nuvem" : "Trazer dados do HTML de teste")}<p class="muted small">Digite a senha de quem criou este arquivo para abrir os dados aqui no aparelho.</p>
    <label class="f">Quem<select id="iw">${users.map(([k, s]) => `<option value="${k}">${esc(s.nome || k)}</option>`).join("")}</select></label>
    <label class="f">Senha<input type="password" id="ip"></label><div id="ierr" class="bad small"></div>
    <div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="iok">Abrir</button></div>`);
  m.querySelector("#iok").onclick = async () => {
    const who = $("#iw").value, pw = $("#ip").value; $("#ierr").textContent = "Abrindo…";
    try {
      if (v.v === 5) { // backup da nuvem: volta igual, com as mesmas senhas
        const s = v.slots[who], {kek} = await derive(pw, s.salt, s.iter), raw = await aesDec(kek, s), hk = await importHK(raw); await openData(hk, v.data);
        const r = await api("setup", {method: "POST", body: {slots: v.slots, data: v.data, as: who}});
        closeModal(); C.hello = null; C.token = r.token; toast("Backup restaurado. Entre com sua senha."); C.token = null; render();
      } else { const o = await Vault.open(v, who, pw); C.importData = o.data; closeModal(); render(); toast("Dados abertos. Agora crie as senhas da versão na nuvem."); }
    } catch (x) { $("#ierr").textContent = /operation|decrypt/i.test(String(x)) ? "Senha incorreta." : x.message; }
  };
};
ACT.recover = () => {
  const h = C.hello;
  const m = openModal(`${mhead("Recuperar acesso")}<p class="muted small">Use o código de recuperação que apareceu quando o cofre foi criado.</p>
    <label class="f">Código de recuperação<input id="rc" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off"></label>
    <label class="f">Para quem é a nova senha<select id="rw">${h.users.map(u => `<option value="${u.id}">${esc(u.nome || u.id)}</option>`).join("")}</select></label>
    <label class="f">Nova senha<input type="password" id="rp"></label><div id="rerr" class="bad small"></div>
    <div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="rok">Redefinir</button></div>`);
  m.querySelector("#rok").onclick = async () => {
    const pw = $("#rp").value, pr = pwProblem(pw); if (pr) return $("#rerr").textContent = pr; $("#rerr").textContent = "Verificando…";
    try {
      const {kek, auth} = await derive(normCode($("#rc").value), h.rec.salt, h.rec.iter), w = await api("recover-wrap", {method: "POST", body: {auth}});
      const raw = await aesDec(kek, w), who = $("#rw").value, slot = await makeSlot(raw, pw, "", false);
      await api("recover", {method: "POST", body: {who, auth, slot}}); closeModal(); S.loginWho = who; C.hello = null; render(); toast("Senha redefinida. Entre com a nova senha.");
    } catch (x) { $("#rerr").textContent = x.message; }
  };
};
function askNewPassword(who, first) {
  const m = openModal(`${mhead(first ? `Bem-vinda, ${userName(S.d, who)}!` : "Trocar minha senha")}${first ? `<p class="muted">Crie uma senha só sua. Daqui pra frente a senha provisória deixa de valer.</p>` : ""}
    <label class="f">Nova senha<input type="password" id="np1" autocomplete="new-password"></label><label class="f">Repita<input type="password" id="np2" autocomplete="new-password"></label>
    <div id="nerr" class="bad small"></div><div class="foot">${first ? "" : `<button class="btn" data-act="close-modal">Cancelar</button>`}<button class="btn primary" id="nok">Salvar senha</button></div>`, {sticky: first});
  m.querySelector("#nok").onclick = async () => {
    const a = $("#np1").value, pr = pwProblem(a); if (pr) return $("#nerr").textContent = pr; if (a !== $("#np2").value) return $("#nerr").textContent = "As senhas não conferem.";
    if (S.demo) { closeModal(); return toast("No modo exemplo a senha não é salva."); }
    try { await api("slot", {method: "PUT", body: {id: who, slot: await makeSlot(S._raw, a, userName(S.d, who), false)}}); closeModal(); commit(first ? `${userName(S.d, who)} criou a própria senha` : "Trocou a senha", () => {}, {quiet: true}); toast("Senha salva."); }
    catch (x) { $("#nerr").textContent = x.message; }
  };
}
ACT["pw-other"] = () => {
  const o = S.d.users.find(u => u.id !== S.me);
  const m = openModal(`${mhead(`Senha provisória para ${o.nome}`)}<p class="muted small">Use se ${esc(o.nome)} esqueceu a senha. No próximo acesso o app pede para criar uma senha nova.</p><label class="f">Senha provisória<input type="password" id="tp" autocomplete="off"></label><div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="tok">Salvar</button></div>`);
  m.querySelector("#tok").onclick = async () => { const p = $("#tp").value; if (p.length < 6) return toast("Use pelo menos 6 caracteres.", {bad: true}); if (S.demo) { closeModal(); return toast("No modo exemplo nada é salvo."); }
    try { await api("slot", {method: "PUT", body: {id: o.id, slot: await makeSlot(S._raw, p, o.nome, true)}}); closeModal(); commit(`Criou senha provisória para ${o.nome}`, () => {}, {quiet: true}); toast("Senha provisória salva."); } catch (x) { toast(x.message, {bad: true}); } };
};
ACT["rec-new"] = async () => { if (S.demo) return toast("No modo exemplo nada é salvo."); const code = recoveryCode(); try { await api("slot", {method: "PUT", body: {id: "rec", slot: await makeSlot(S._raw, normCode(code), "", false)}}); commit("Gerou novo código de recuperação", () => {}, {quiet: true}); showRecovery(code); } catch (x) { toast(x.message, {bad: true}); } };
ACT.backup = async () => { if (S.demo) return toast("No modo exemplo não há cofre para salvar."); try { const b = await api("backup"); download(`gestor-casal-${todayISO()}.gfcasal`, JSON.stringify(b), "application/json"); toast("Backup baixado (criptografado)."); } catch (x) { toast(x.message, {bad: true}); } };
ACT.wipe = () => toast("Na versão na nuvem os dados ficam no banco da Cloudflare. Para apagar tudo, exclua o banco D1 no painel da Cloudflare.");
CHG.restore = () => toast("Para restaurar um backup na nuvem, crie um projeto novo e use \"Trazer dados\" na tela inicial.");
const _userEdit = ACT["user-edit"];
ACT["user-edit"] = a => { _userEdit(a); const m = $(".modal form"); if (!m) return; m.addEventListener("submit", () => { const n = m.querySelector('[name="nome"]').value.trim(); if (n) api("name", {method: "PUT", body: {id: a.dataset.id, nome: n}}).catch(() => {}); }); };

/* ---------- Google Drive: backup criptografado ---------- */
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file", DRIVE_FOLDER = "Gestor do Casal", DRIVE_FILE = "gestor-casal-backup.gfcasal", SNAP_KEEP = 15;
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const DRIVE = {token: null, exp: 0, busy: false, err: ""};
const driveCid = () => (S.d && S.d.cfg.driveCid) || "";
const driveReady = () => !!(DRIVE.token && Date.now() < DRIVE.exp - 60000);
const driveDoneToday = () => (S.d && (S.d.cfg.driveLast || "").slice(0, 10)) === todayISO();
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error("Não consegui carregar o login do Google.")); document.head.appendChild(s); });
}
async function driveConnect() {
  if (!driveCid()) throw new Error("Falta o Client ID do Google. Cole em Configurações.");
  await loadGis();
  return new Promise((res, rej) => {
    const tc = google.accounts.oauth2.initTokenClient({client_id: driveCid(), scope: DRIVE_SCOPE,
      callback: r => { if (r.error) return rej(new Error("O Google recusou: " + r.error)); DRIVE.token = r.access_token; DRIVE.exp = Date.now() + (+r.expires_in || 3600) * 1000; lsSet("gc_drive_on", "1"); res(); },
      error_callback: e => rej(new Error(e?.type === "popup_closed" ? "Janela do Google fechada antes de terminar." : e?.type === "popup_failed_to_open" ? "O navegador bloqueou a janela do Google. Permita pop-ups para este site." : "Não consegui conectar ao Google."))});
    tc.requestAccessToken({prompt: lsGet("gc_drive_on") ? "" : "consent"});
  });
}
async function gapi(url, opts = {}) {
  const r = await fetch(url, {...opts, headers: {...(opts.headers || {}), Authorization: "Bearer " + DRIVE.token}});
  if (r.status === 401) { DRIVE.token = null; throw new Error("A conexão com o Drive expirou. Toque em fazer backup de novo."); }
  if (!r.ok) throw new Error(`O Google Drive respondeu ${r.status}.`);
  return r;
}
const DAPI = "https://www.googleapis.com/drive/v3/files", DUP = "https://www.googleapis.com/upload/drive/v3/files";
const qs = o => Object.entries(o).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
async function dfind(q, fields = "files(id,name,modifiedTime)") { const r = await gapi(`${DAPI}?${qs({q, fields, spaces: "drive", pageSize: 100})}`); return (await r.json()).files || []; }
async function driveFolder() {
  const ex = await dfind(`name='${DRIVE_FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`); if (ex[0]) return ex[0].id;
  const r = await gapi(DAPI + "?fields=id", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({name: DRIVE_FOLDER, mimeType: "application/vnd.google-apps.folder"})}); return (await r.json()).id;
}
async function dput(folder, name, content) {
  const ex = await dfind(`'${folder}' in parents and name='${name}' and trashed=false`);
  if (ex[0]) { await gapi(`${DUP}/${ex[0].id}?uploadType=media`, {method: "PATCH", headers: {"Content-Type": "application/octet-stream"}, body: content}); return; }
  const bnd = "gc" + uid(), meta = JSON.stringify({name, parents: [folder], mimeType: "application/octet-stream"});
  await gapi(`${DUP}?uploadType=multipart&fields=id`, {method: "POST", headers: {"Content-Type": "multipart/related; boundary=" + bnd}, body: `--${bnd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${bnd}\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n--${bnd}--`});
}
async function driveBackup() {
  DRIVE.busy = true; DRIVE.err = ""; refreshDrive();
  try {
    const txt = JSON.stringify(await api("backup")), folder = await driveFolder();
    await dput(folder, DRIVE_FILE, txt); await dput(folder, `gestor-casal-${todayISO()}.gfcasal`, txt);
    const snaps = (await dfind(`'${folder}' in parents and name contains 'gestor-casal-2' and trashed=false`, "files(id,name)")).sort((a, b) => b.name.localeCompare(a.name));
    for (const s of snaps.slice(SNAP_KEEP)) await gapi(`${DAPI}/${s.id}`, {method: "DELETE"}).catch(() => {});
    await commit(`Backup no Google Drive feito por ${userName(S.d, S.me)}`, d => { d.cfg.driveLast = new Date().toISOString(); d.cfg.driveBy = S.me; }, {quiet: true});
  } catch (e) { DRIVE.err = e.message; throw e; }
  finally { DRIVE.busy = false; refreshDrive(); }
}
/* backup do dia: roda sozinho quando o Google já está conectado neste aparelho */
function driveMaybe(onLogin) {
  if (S.demo || !driveCid() || driveDoneToday() || DRIVE.busy) return;
  if (driveReady()) driveBackup().catch(e => console.warn(e));
  else if (onLogin && lsGet("gc_drive_on")) refreshDrive();
}
async function driveClick() {
  try { if (!driveReady()) await driveConnect(); await driveBackup(); toast("Backup salvo no Google Drive."); }
  catch (e) { toast(e.message, {bad: true}); }
  render();
}
function driveSideBadge() {
  if (!driveCid()) return `<button class="btn small ghost" data-go="config" style="justify-content:flex-start">${icon("download")} Ligar backup no Drive</button>`;
  if (DRIVE.busy) return `<div class="tiny">${icon("sync")} Salvando no Drive…</div>`;
  const l = S.d.cfg.driveLast, when = l ? new Date(l).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : "nunca";
  return driveDoneToday() ? `<div class="tiny good">${icon("check")} Drive: backup de hoje feito (${esc(when)})</div>` : `<button class="btn small" data-act="drive" style="justify-content:flex-start">${icon("download")} Fazer o backup de hoje</button>`;
}
function refreshDrive() { if (S.d && !$(".modal-bg")) softRender(); }
ACT.drive = () => driveClick();
ACT["drive-cid"] = () => { const v = ($("#dcid").value || "").trim(); if (v && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) return toast("Esse não parece um Client ID do Google (termina com .apps.googleusercontent.com).", {bad: true}); commit(v ? "Ligou o backup no Google Drive" : "Desligou o backup no Google Drive", d => { d.cfg.driveCid = v; }); };
V.extraConfig = d => panel(`${icon("download")} Backup automático no Google Drive`, `<p class="small muted" style="margin-top:0">Uma vez por dia, quando um de vocês abre o app, uma cópia criptografada vai para a pasta "${DRIVE_FOLDER}" no Drive de quem conectou. Ficam as últimas ${SNAP_KEEP} cópias. O app só enxerga os arquivos que ele mesmo criou.</p>
  <label class="f">Client ID do Google<input class="inp" id="dcid" value="${esc(d.cfg.driveCid || "")}" placeholder="123456-abc.apps.googleusercontent.com" autocomplete="off"></label>
  <div class="btns"><button class="btn" data-act="drive-cid">${icon("check")} Salvar Client ID</button>${d.cfg.driveCid ? `<button class="btn primary" data-act="drive">${icon("download")} ${lsGet("gc_drive_on") ? "Fazer backup agora" : "Conectar meu Google Drive"}</button>` : ""}</div>
  ${d.cfg.driveLast ? `<p class="tiny muted" style="margin-bottom:0">Último backup: ${esc(new Date(d.cfg.driveLast).toLocaleString("pt-BR"))} por ${esc(userName(d, d.cfg.driveBy))}.</p>` : ""}${DRIVE.err ? `<p class="tiny bad">${esc(DRIVE.err)}</p>` : ""}`);
const _extraConfig = V.extraConfig;
V.extraConfig = d => _extraConfig(d) + (PWA.installed ? "" : panel(`${icon("download")} App no celular`, `<p class="small muted" style="margin-top:0">Instale o Gestor do Casal na tela inicial do celular. Ele abre em tela cheia, como um app, e continua sincronizado entre vocês dois.</p><div class="btns">${installBtn("primary")}</div>`));
