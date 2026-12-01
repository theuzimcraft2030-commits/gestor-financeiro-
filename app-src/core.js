"use strict";
/* ============================================================
   Gestor do Casal · núcleo: utilitários, ícones, cofre e estado
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const num = x => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
const round2 = v => Math.round(v * 100) / 100;
const sum = (arr, fn = x => x) => arr.reduce((a, x) => a + num(fn(x)), 0);
const pad = n => String(n).padStart(2, "0");
const brl = x => (x < -0.004 ? "-" : "") + "R$ " + Math.abs(x).toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const brl0 = x => (x < -0.5 ? "-" : "") + "R$ " + Math.round(Math.abs(x)).toLocaleString("pt-BR");
const pct = x => (Number.isFinite(x) ? x * 100 : 0).toLocaleString("pt-BR", {maximumFractionDigits: 0}) + "%";
const kfmt = v => Math.abs(v) >= 1000 ? (v / 1000).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + "k" : Math.round(v).toLocaleString("pt-BR");
const brlShort = v => Math.abs(v) >= 1000 ? "R$ " + (v / 1000).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " mil" : "R$ " + Math.round(v);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MC = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
let NOW = null; // permite fixar a data nos testes
const today = () => NOW ? new Date(NOW) : new Date();
const iso = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const todayISO = () => iso(today());
const curYM = () => todayISO().slice(0, 7);
const addMonths = (ym, k) => { const [y, m] = ym.split("-").map(Number), t = y * 12 + (m - 1) + k; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
const monthsBetween = (a, b) => { const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const ymLabel = ym => { const [y, m] = ym.split("-"); return `${MC[+m - 1]}/${y.slice(2)}`; };
const ymLong = ym => { const [y, m] = ym.split("-"); return `${MESES[+m - 1]} de ${y}`; };
const daysIn = ym => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); };
const fmtDate = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(2, 4) : "";
const fmtDay = s => s ? s.slice(8, 10) + " " + MC[+s.slice(5, 7) - 1] : "";
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const uid = () => { const a = crypto.getRandomValues(new Uint8Array(9)); return [...a].map(b => b.toString(36).padStart(2, "0")).join("").slice(0, 14); };
const norm = s => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- ícones (traço, estilo linha) ---------- */
const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  upload: "M12 15V3m0 0-4.5 4.5M12 3l4.5 4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3",
  card: "M2.5 6.5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2zM2.5 10h19M6.5 15h4",
  bank: "M3 21h18M4 10h16M12 3 3.5 8h17zM6 10v8M10 10v8M14 10v8M18 10v8",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
  trend_down: "M3 7l7 7 4-4 7 7M21 11v6h-6",
  trend_up: "M3 17l7-7 4 4 7-7M21 13V7h-6",
  piggy: "M5 11a7 6 0 0 1 12.5-3.5L20 7v4l1.5 1-1.5 2h-2l-1.5 3H14v-2h-4v2H8l-1.2-3A6 6 0 0 1 5 11zM16 10h.01M3 10.5c0 1 .8 1.5 2 1.5",
  heart: "M12 20.5S3.5 15.5 3.5 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.5c0 6-8.5 11-8.5 11z",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6",
  calendar: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 2.5v3M16 2.5v3",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7",
  x: "M6 6l12 12M18 6 6 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  menu: "M4 7h16M4 12h16M4 17h16",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7.5M19 14.5a6 6 0 0 1 3 5.5v1",
  scale: "M12 3v18M7 21h10M4 7h16M4 7l-2.5 6a3 3 0 0 0 5 0zM20 7l-2.5 6a3 3 0 0 0 5 0zM12 3l-2 1.5M12 3l2 1.5",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  download: "M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6",
  layers: "M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5",
  wallet: "M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01",
  cut: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 7.9 20 20M8.1 16.1 20 4",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  key: "M15 9a4 4 0 1 1-3.5 6L4 22H2v-3l7.5-7.5A4 4 0 0 1 15 9zM16.5 7.5h.01",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  sync: "M21 12a9 9 0 0 1-15.5 6.3M3 12A9 9 0 0 1 18.5 5.7M18.5 2v4h-4M5.5 22v-4h4",
};
const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;

/* ---------- cofre: chave do casal embrulhada pela senha de cada um ---------- */
const VKEY = "gestor_casal_v4";
const KDF_ITER = 310000;
const te = new TextEncoder(), td = new TextDecoder();
const b64 = buf => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function kek(pw, salt, iter = KDF_ITER) {
  const base = await crypto.subtle.importKey("raw", te.encode(pw), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name: "PBKDF2", salt, iterations: iter, hash: "SHA-256"}, base, {name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
}
async function aesEnc(key, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, bytes); return {iv: b64(iv), ct: b64(ct)}; }
async function aesDec(key, box) { return new Uint8Array(await crypto.subtle.decrypt({name: "AES-GCM", iv: unb64(box.iv)}, key, unb64(box.ct))); }
const importHK = raw => crypto.subtle.importKey("raw", raw, {name: "AES-GCM"}, false, ["encrypt", "decrypt"]);
async function wrapFor(raw, pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); const k = await kek(pw, salt); return {salt: b64(salt), iter: KDF_ITER, ...(await aesEnc(k, raw))}; }
async function unwrapWith(slot, pw) { const k = await kek(pw, unb64(slot.salt), slot.iter || KDF_ITER); return aesDec(k, slot); }
const Vault = {
  read() { try { return JSON.parse(localStorage.getItem(VKEY) || "null"); } catch { return null; } },
  write(v) { localStorage.setItem(VKEY, JSON.stringify(v)); },
  async create(users, data) { // users: [{id,nome,pw,temp}]
    const raw = crypto.getRandomValues(new Uint8Array(32)), rec = recoveryCode();
    const slots = {};
    for (const u of users) slots[u.id] = {...(await wrapFor(raw, u.pw)), temp: !!u.temp};
    slots.rec = await wrapFor(raw, rec.replace(/-/g, ""));
    const hk = await importHK(raw), v = {v: 4, app: "gestor-casal", slots, rev: 1, data: await aesEnc(hk, te.encode(JSON.stringify(data)))};
    return {vault: v, hk, raw, recovery: rec};
  },
  async open(v, who, pw) {
    const slot = v.slots[who]; if (!slot) throw new Error("Usuário não encontrado neste cofre.");
    let raw; try { raw = await unwrapWith(slot, who === "rec" ? pw.replace(/[-\s]/g, "").toUpperCase() : pw); } catch { throw new Error("Senha incorreta."); }
    const hk = await importHK(raw), data = JSON.parse(td.decode(await aesDec(hk, v.data)));
    return {hk, raw, data, temp: !!slot.temp};
  },
  async seal(v, hk, data) { return {...v, rev: (v.rev || 0) + 1, data: await aesEnc(hk, te.encode(JSON.stringify(data)))}; },
};
function recoveryCode() { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = crypto.getRandomValues(new Uint8Array(20)); return [...b].map(x => A[x % A.length]).join("").match(/.{5}/g).join("-"); }
const pwProblem = pw => pw.length < 8 ? "Use pelo menos 8 caracteres." : !/[0-9]/.test(pw) || !/[a-zA-Z]/.test(pw) ? "Misture letras e números." : "";

/* ---------- modelo de dados ---------- */
const CASAL = "casal";
const UCOL = {u1: "#5EEAD4", u2: "#F9A8D4", casal: "#A78BFA"};
const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
const BANKC = ["#5EEAD4", "#A78BFA", "#F9A8D4", "#FDBA74", "#7DD3FC", "#86EFAC", "#FDE68A"];
const CARDG = [["#3B2A8C", "#A78BFA"], ["#0E5E6F", "#5EEAD4"], ["#7A2457", "#F9A8D4"], ["#7A3B12", "#FDBA74"], ["#1E2550", "#6E7BC4"], ["#14532D", "#86EFAC"], ["#1E3A8A", "#7DD3FC"]];
function newData(n1, n2) {
  return {schema: 4, criado: todayISO(),
    users: [{id: "u1", nome: n1 || "Eu", salario: 0, extras: 0, diaPag: 5}, {id: "u2", nome: n2 || "Parceira", salario: 0, extras: 0, diaPag: 5}],
    contas: [], cartoes: [], txs: [], imports: [], fixas: [], dividas: [], metas: [], acertos: [],
    orc: {}, regras: {}, pagos: {}, economia: {}, log: [],
    cdb: {saldo: 0, aporte: 0, pctCdi: 100, cdi: 14.15, meses: 36},
    cfg: {divisao: "proporcional", pctU1: 50, reservaMeses: 6, poupancaMeta: 10, autoLockMin: 15}};
}
function migrate(d) {
  const b = newData();
  for (const k in b) if (d[k] === undefined) d[k] = b[k];
  for (const k in b.cfg) if (d.cfg[k] === undefined) d.cfg[k] = b.cfg[k];
  for (const k in b.cdb) if (d.cdb[k] === undefined) d.cdb[k] = b.cdb[k];
  for (const v of d.dividas) { if (!v.resp) v.resp = v.dono || CASAL; if (v.titular === undefined) v.titular = v.dono && v.dono !== CASAL ? v.dono : ""; }
  for (const f of d.fixas) { if (f.titular === undefined) f.titular = ""; if (f.pagador === undefined) f.pagador = ""; }
  return d;
}
const userName = (d, id) => id === CASAL ? "Casal" : (d.users.find(u => u.id === id) || {}).nome || "—";
const income = u => num(u.salario) + num(u.extras);
const inView = (view, owner) => view === CASAL || owner === view || owner === CASAL;
