/* ============================================================
   App: estado, gravação com histórico e desfazer, login, casca e formulários
   ============================================================ */
const S = {d: null, hk: null, vault: null, me: null, view: CASAL, page: "inicio", undo: [], demo: false, ym: null, flt: {}, imp: null, lastSeen: Date.now(), card: null, fatYm: null, divExtra: 300, divMethod: "avalanche"};
const ACT = {}, CHG = {}, V = {};
const PAGES = [
  ["Visão geral", [["inicio", "home", "Início"], ["projecao", "calendar", "Próximos meses"]]],
  ["Dinheiro", [["lancamentos", "list", "Lançamentos"], ["importar", "upload", "Importar extratos"], ["faturas", "receipt", "Faturas"], ["cartoes", "card", "Contas e cartões"]]],
  ["Planejamento", [["fixas", "repeat", "Contas e responsáveis"], ["orcamento", "target", "Orçamento"], ["dividas", "trend_down", "Dívidas"], ["metas", "piggy", "Metas e CDB"]]],
  ["Casal", [["gastos", "users", "Gastos de cada um"], ["casal", "scale", "Acerto do casal"], ["economia", "cut", "Onde economizar"]]],
  ["Sistema", [["historico", "clock", "Histórico"], ["config", "gear", "Configurações"]]],
];
const PAGE_LIST = PAGES.flatMap(g => g[1]);
const TABS = [["inicio", "home", "Início"], ["lancamentos", "list", "Lançar"], ["__add", "plus", ""], ["faturas", "receipt", "Faturas"], ["__menu", "menu", "Mais"]];

/* ---------- gravação ---------- */
function logEv(txt) { S.d.log.unshift({t: new Date().toISOString(), u: S.me, txt}); if (S.d.log.length > 400) S.d.log.length = 400; }
async function persist() {
  if (S.demo || !S.hk) return;
  try { S.vault = await Vault.seal(S.vault, S.hk, S.d); Vault.write(S.vault); }
  catch (e) { console.error(e); toast("Não consegui salvar neste navegador. Exporte um backup em Configurações.", {bad: true}); }
}
async function commit(txt, fn, opts = {}) {
  const before = JSON.stringify(S.d);
  fn(S.d);
  S.undo.push({before, txt}); if (S.undo.length > 30) S.undo.shift();
  logEv(txt); render();
  if (!opts.quiet) toast(txt, {undo: true});
  await persist(fn, txt);
}
async function undo() {
  const u = S.undo.pop(); if (!u) return toast("Nada para desfazer.");
  S.d = migrate(JSON.parse(u.before)); logEv("Desfez: " + u.txt); await persist(); closeModal(); render(); toast("Desfeito: " + u.txt);
}
/* sincronização entre abas (simula a sincronização ao vivo da versão na nuvem) */
window.addEventListener("storage", async e => {
  if (e.key !== VKEY || !S.hk || S.demo) return;
  const v = Vault.read(); if (!v || v.rev <= (S.vault?.rev || 0)) return;
  try { S.d = migrate(JSON.parse(td.decode(await aesDec(S.hk, v.data)))); S.vault = v; render(); const last = S.d.log[0]; toast(`Atualizado: ${last ? userName(S.d, last.u) + " · " + last.txt : "nova versão"}`); } catch (x) { console.error(x); }
});

/* ---------- toast ---------- */
function toast(msg, o = {}) {
  $$(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast glass" + (o.bad ? " bad" : ""); t.setAttribute("role", "status");
  t.innerHTML = `<span>${esc(msg)}</span>${o.undo ? `<button class="btn small" data-act="undo">${icon("undo")} Desfazer</button>` : ""}`;
  document.body.appendChild(t); setTimeout(() => t.remove(), o.undo ? 6000 : 3600);
}

/* ---------- modal ---------- */
function openModal(html, o = {}) {
  closeModal(); const bg = document.createElement("div"); bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${o.wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
  bg.addEventListener("mousedown", e => { if (e.target === bg && !o.sticky) closeModal(); });
  document.body.appendChild(bg); const f = bg.querySelector("[autofocus]") || bg.querySelector("input,select"); if (f && !isPhone()) setTimeout(() => f.focus(), 30);
  return bg;
}
const closeModal = () => $$(".modal-bg").forEach(m => m.remove());
const mhead = t => `<h2><span>${esc(t)}</span><button class="btn icon ghost" data-act="close-modal" aria-label="Fechar">${icon("x")}</button></h2>`;
/* formulário genérico: fields = [{k,l,t,opts,step,ph,req,full,help}] */
function fieldHtml(f, v) {
  const val = v ?? f.def ?? "";
  if (f.t === "select") return `<label class="f" ${f.full ? 'style="grid-column:1/-1"' : ""}>${esc(f.l)}<select name="${f.k}">${f.opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? "selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`;
  if (f.t === "check") return `<label class="check" style="grid-column:1/-1"><input type="checkbox" name="${f.k}" ${val ? "checked" : ""}> ${esc(f.l)}</label>`;
  return `<label class="f" ${f.full ? 'style="grid-column:1/-1"' : ""}>${esc(f.l)}<input name="${f.k}" type="${f.t || "text"}" ${f.t === "number" ? `step="${f.step || "0.01"}" inputmode="decimal"` : ""} value="${esc(val)}" placeholder="${esc(f.ph || "")}" ${f.req ? "required" : ""}>${f.help ? `<span class="tiny muted">${esc(f.help)}</span>` : ""}</label>`;
}
function formModal(title, fields, item, onSave, o = {}) {
  const m = openModal(`${mhead(title)}<form><div class="form2">${fields.map(f => fieldHtml(f, item ? item[f.k] : undefined)).join("")}</div>
    <div class="foot">${o.onDelete ? `<button type="button" class="btn danger" data-del style="margin-right:auto">${icon("trash")} Excluir</button>` : ""}<button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">${icon("check")} Salvar</button></div></form>`);
  m.querySelector("form").onsubmit = e => {
    e.preventDefault(); const out = {};
    for (const f of fields) { const el = m.querySelector(`[name="${f.k}"]`); out[f.k] = f.t === "check" ? el.checked : f.t === "number" ? num(parseNum(el.value) ?? el.value) : el.value.trim(); }
    const miss = fields.find(f => f.req && !out[f.k]); if (miss) return toast(`Preencha: ${miss.l}`, {bad: true});
    closeModal(); onSave(out);
  };
  if (o.onDelete) m.querySelector("[data-del]").onclick = () => { closeModal(); o.onDelete(); };
  return m;
}
function confirmModal(title, text, okLabel, onOk, danger) {
  const m = openModal(`${mhead(title)}<p class="muted">${esc(text)}</p><div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn ${danger ? "danger" : "primary"}" data-ok>${esc(okLabel)}</button></div>`);
  m.querySelector("[data-ok]").onclick = () => { closeModal(); onOk(); };
}
const ownerOpts = (d, withCasal = true) => [...d.users.map(u => [u.id, u.nome]), ...(withCasal ? [[CASAL, "Do casal"]] : [])];
const catOpts = (inc = false) => CATS.filter(c => inc || c !== "Outras entradas").map(c => [c, c]);

/* ---------- pedaços de interface ---------- */
const avatar = (n, c, sm) => `<div class="av ${sm ? "sm" : ""}" style="background:${c || BANKC[hash(n) % BANKC.length]}">${esc((String(n || "?").split(/\s+/).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase())}</div>`;
const uAvatar = (d, id, sm) => avatar(userName(d, id), UCOL[id], sm);
const chip = (n, c, cls = "") => `<span class="chip ${cls}">${c ? `<i style="background:${c}"></i>` : ""}${esc(n)}</span>`;
const ownerChip = (d, id) => chip(id === CASAL ? "Casal" : userName(d, id), UCOL[id]);
const bar = (p, c) => { p = clamp(p, 0, 1); c = c || (p < .6 ? "var(--good)" : p < .85 ? "var(--warn)" : "var(--bad)"); return `<div class="bar"><span style="width:${(p * 100).toFixed(1)}%;background:${c}"></span></div>`; };
const kpi = (l, v, s, ic, tone = "") => `<div class="kpi glass"><div class="top"><div class="ic">${icon(ic)}</div>${esc(l)}</div><div class="v ${tone}" title="${esc(v)}">${esc(v)}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`;
const empty = (t, s = "", btns = "") => `<div class="empty"><b>${esc(t)}</b>${esc(s)}${btns ? `<div class="btns">${btns}</div>` : ""}</div>`;
const panel = (title, inner, extra = "") => `<div class="panel glass">${title ? `<h3><span>${title}</span>${extra}</h3>` : ""}${inner}</div>`;
const sec = (t, extra = "") => `<div class="sec"><span>${esc(t)}</span>${extra}</div>`;
const viewSwitch = d => `<div class="seg" role="tablist" aria-label="Ver por pessoa">${[[CASAL, "Casal"], ...d.users.map(u => [u.id, u.nome])].map(([k, n]) => `<button data-act="view" data-v="${k}" class="${S.view === k ? "on" : ""}"><span class="dot" style="background:${UCOL[k]}"></span>${esc(n)}</button>`).join("")}</div>`;
const head = (title, sub, right = "") => `<div class="pagehead"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${right}</div>`;
const monthNav = (ym, act = "ym") => `<div class="seg"><button data-act="${act}" data-k="-1" aria-label="Mês anterior">‹</button><button class="on" style="min-width:120px;justify-content:center">${esc(ymLabel(ym))}</button><button data-act="${act}" data-k="1" aria-label="Próximo mês">›</button></div>`;
const tick = (on, act, id, extra = "") => `<button class="tick ${on ? "on" : ""}" data-act="${act}" data-id="${esc(id)}" ${extra} aria-label="${on ? "Desmarcar pago" : "Marcar como pago"}">${icon("check")}</button>`;

/* ---------- casca ---------- */
function render() {
  const app = $("#app");
  if (!S.d) { app.innerHTML = V.login(); return; }
  const d = S.d; let nAl = 0;
  try { nAl = alerts(d, S.view).filter(a => a[0] === "bad").length; } catch (e) { console.error(e); }
  const pg = PAGE_LIST.find(p => p[0] === S.page) || PAGE_LIST[0], me = d.users.find(u => u.id === S.me) || d.users[0];
  let body; try { body = V[pg[0]](d); } catch (e) { console.error(e); body = empty("Algo deu errado nesta tela.", String(e.message || e)); }
  app.innerHTML = `<header class="topbar glass"><div class="logo sm">${icon("heart")}</div><div class="tb-title">${esc(pg[2])}</div>
    <button class="tb-btn" data-go="inicio" aria-label="Alertas">${icon("bell")}${nAl ? `<em>${nAl}</em>` : ""}</button><button class="tb-btn" data-act="menu" aria-label="Abrir menu">${icon("menu")}</button></header>
  <div class="scrim" data-act="menu-close"></div>
  <div class="layout"><aside class="glass">
    <div class="brand"><div class="logo">${icon("heart")}</div><div><b>Gestor do Casal</b><span class="grad small" style="font-weight:700">${esc(d.users.map(u => u.nome).join(" & "))}</span></div></div>
    ${PAGES.map(([g, items]) => `<div class="navg">${esc(g)}</div><nav>${items.map(([k, ic, l]) => `<a data-go="${k}" class="${S.page === k ? "on" : ""}">${icon(ic)}<span>${esc(l)}</span>${k === "inicio" && nAl ? `<em>${nAl}</em>` : ""}</a>`).join("")}</nav>`).join("")}
    <div class="side-foot">
      ${S.demo ? `<div class="note warn tiny">Modo exemplo: nada é salvo.</div>` : (V.sideExtra ? V.sideExtra(d) : "")}
      <div class="me">${uAvatar(d, me.id)}<div style="flex:1;min-width:0"><div class="n">${esc(me.nome)}</div><div class="s">${S.demo ? "Dados de exemplo" : "Cofre criptografado"}</div></div><button class="btn icon ghost" data-act="lock" title="Bloquear" aria-label="Bloquear">${icon("lock")}</button></div>
    </div></aside>
    <main id="main">${body}</main></div>
  <button class="fab" data-act="add" aria-label="Novo lançamento" title="Novo lançamento">${icon("plus")}</button>
  <nav class="tabbar glass">${TABS.map(([k, ic, l]) => k === "__add" ? `<a class="plus" data-act="add" aria-label="Novo lançamento"><span>${icon(ic)}</span></a>` : k === "__menu" ? `<a data-act="menu" class="${TABS.some(t => t[0] === S.page) ? "" : "on"}">${icon(ic)}${l}</a>` : `<a data-go="${k}" class="${S.page === k ? "on" : ""}">${icon(ic)}${l}</a>`).join("")}</nav>`;
  document.body.classList.remove("menu-open");
}
function go(p) { S.page = p; closeModal(); render(); window.scrollTo(0, 0); }
function lock() { S.d = S.hk = S._raw = null; S.undo = []; S.demo = false; S.imp = null; closeModal(); render(); }

/* ---------- eventos delegados ---------- */
document.addEventListener("click", e => {
  S.lastSeen = Date.now(); showTip(e);
  const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const a = e.target.closest("[data-act]"); if (!a) return;
  const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); fn(a, e); }
});
document.addEventListener("change", e => { const c = e.target.closest("[data-chg]"); if (c && CHG[c.dataset.chg]) CHG[c.dataset.chg](c, e); });
document.addEventListener("input", e => { const c = e.target.closest("[data-inp]"); if (c && CHG[c.dataset.inp]) CHG[c.dataset.inp](c, e); });
document.addEventListener("mousemove", showTip);
document.addEventListener("keydown", e => {
  S.lastSeen = Date.now();
  if (e.key === "Escape") { closeModal(); document.body.classList.remove("menu-open"); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && S.d && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "")) { e.preventDefault(); undo(); }
  if (e.key === "n" && S.d && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "") && !$(".modal-bg")) { e.preventDefault(); quickAdd(); }
});
setInterval(() => { if (S.d && !S.demo && Date.now() - S.lastSeen > num(S.d.cfg.autoLockMin || 15) * 60000) { lock(); toast("Cofre bloqueado depois de um tempo sem uso."); } }, 20000);
let lastBp = -1; const bp = () => window.innerWidth < 640 ? 0 : window.innerWidth <= 900 ? 1 : 2;
window.addEventListener("resize", () => { clearTimeout(window._rz); window._rz = setTimeout(() => { const b = bp(); if (b === lastBp || !S.d) return; lastBp = b; const ae = document.activeElement; if ($(".modal-bg") || (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName))) return; render(); }, 180); });

Object.assign(ACT, {
  "close-modal": closeModal, undo, lock,
  menu: () => document.body.classList.toggle("menu-open"), "menu-close": () => document.body.classList.remove("menu-open"),
  view: a => { S.view = a.dataset.v; render(); },
  add: () => quickAdd(),
  ym: a => { S.ym = addMonths(S.ym || curYM(), +a.dataset.k); render(); },
});

/* ---------- login e criação do cofre ---------- */
V.login = () => {
  const v = Vault.read();
  const foot = `<div class="btns" style="margin-top:14px"><button class="btn" data-act="demo" style="flex:1">${icon("eye")} Ver com dados de exemplo</button>
    <label class="btn" style="flex:1">${icon("upload")} Restaurar backup<input type="file" accept=".gfcasal,.json" hidden data-chg="restore"></label></div>`;
  const brand = `<div class="logo" style="width:58px;height:58px;border-radius:19px">${icon("heart")}</div><h1 style="margin-top:16px">Gestor do <span class="grad">Casal</span></h1>`;
  if (v && v.slots) {
    const users = Object.entries(v.slots).filter(([k]) => k !== "rec");
    const sel = S.loginWho || users[0][0];
    return `<div class="login">${brand}<p class="sub">Escolha quem está entrando. Cada um tem a própria senha.</p><div class="card glass">
      <div class="who">${users.map(([k, s]) => `<button data-act="who" data-v="${k}" class="${k === sel ? "on" : ""}">${avatar(s.nome || k, UCOL[k])}${esc(s.nome || k)}${s.temp ? `<span class="tiny muted">primeiro acesso</span>` : ""}</button>`).join("")}</div>
      <form data-form="login"><label class="f">Senha<input type="password" id="pw" autocomplete="current-password" autofocus></label>
      <button class="btn primary" style="width:100%">${icon("lock")} Entrar</button></form>
      <div id="err" class="bad small" style="margin-top:10px;min-height:18px"></div>
      <button class="btn ghost small" data-act="recover" style="width:100%">Esqueci a senha (usar código de recuperação)</button></div>${foot}</div>`;
  }
  return `<div class="login">${brand}<p class="sub">Um cofre só para vocês dois. Tudo fica criptografado neste aparelho com AES-256. Nem o servidor nem ninguém consegue ler sem a senha.</p>
    <div class="card glass"><form data-form="create"><div class="form2">
      <label class="f">Seu nome<input id="n1" placeholder="Matheus" required></label><label class="f">Nome dela<input id="n2" placeholder="Nome da namorada" required></label></div>
      <label class="f">Sua senha<input type="password" id="p1" autocomplete="new-password" required></label>
      <label class="f">Repita sua senha<input type="password" id="p2" autocomplete="new-password" required></label>
      <label class="f">Senha provisória para ela<input type="password" id="p3" autocomplete="off" required><span class="tiny muted">No primeiro acesso ela troca por uma senha só dela.</span></label>
      <button class="btn primary" style="width:100%">${icon("shield")} Criar nosso cofre</button></form>
      <div id="err" class="bad small" style="margin-top:10px;min-height:18px"></div></div>${foot}</div>`;
};
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  const err = m => { const el = $("#err"); if (el) el.textContent = m; };
  if (f.dataset.form === "create") {
    const n1 = $("#n1").value.trim(), n2 = $("#n2").value.trim(), p1 = $("#p1").value, p2 = $("#p2").value, p3 = $("#p3").value;
    if (!n1 || !n2) return err("Preencha os dois nomes.");
    const pr = pwProblem(p1); if (pr) return err("Sua senha: " + pr); if (p1 !== p2) return err("As senhas não conferem.");
    if (p3.length < 6) return err("A senha provisória dela precisa de pelo menos 6 caracteres."); if (p3 === p1) return err("Use uma senha provisória diferente da sua.");
    err("Criando o cofre…");
    const data = newData(n1, n2); data.log.unshift({t: new Date().toISOString(), u: "u1", txt: "Criou o cofre do casal"});
    const r = await Vault.create([{id: "u1", pw: p1}, {id: "u2", pw: p3, temp: true}], data);
    r.vault.slots.u1.nome = n1; r.vault.slots.u2.nome = n2; Vault.write(r.vault);
    Object.assign(S, {vault: r.vault, hk: r.hk, _raw: r.raw, d: data, me: "u1", page: "inicio", demo: false, view: CASAL, lastSeen: Date.now()}); render(); showRecovery(r.recovery);
  }
  if (f.dataset.form === "login") {
    const v = Vault.read(), who = S.loginWho || Object.keys(v.slots).find(k => k !== "rec"); err("Abrindo…");
    try { const o = await Vault.open(v, who, $("#pw").value); Object.assign(S, {vault: v, hk: o.hk, _raw: o.raw, d: migrate(o.data), me: who, page: "inicio", demo: false, view: CASAL, lastSeen: Date.now(), undo: []}); render(); if (o.temp) askNewPassword(who, true); }
    catch (x) { await new Promise(r => setTimeout(r, 700)); err(x.message); }
  }
});
Object.assign(ACT, {
  who: a => { S.loginWho = a.dataset.v; render(); },
  demo: () => { Object.assign(S, {d: demoData(), demo: true, me: "u1", page: "inicio", view: CASAL, undo: []}); render(); },
  recover: () => {
    const v = Vault.read(), users = Object.entries(v.slots).filter(([k]) => k !== "rec");
    const m = openModal(`${mhead("Recuperar acesso")}<p class="muted small">Use o código de recuperação que apareceu quando o cofre foi criado.</p>
      <label class="f">Código de recuperação<input id="rc" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off"></label>
      <label class="f">Para quem é a nova senha<select id="rw">${users.map(([k, s]) => `<option value="${k}">${esc(s.nome || k)}</option>`).join("")}</select></label>
      <label class="f">Nova senha<input type="password" id="rp"></label><div id="rerr" class="bad small"></div>
      <div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="rok">Redefinir</button></div>`);
    m.querySelector("#rok").onclick = async () => {
      const pw = $("#rp").value, pr = pwProblem(pw); if (pr) return $("#rerr").textContent = pr;
      try { const o = await Vault.open(v, "rec", $("#rc").value); const who = $("#rw").value; v.slots[who] = {...(await wrapFor(o.raw, pw)), nome: v.slots[who].nome}; Vault.write(v); closeModal(); toast("Senha redefinida. Entre com a nova senha."); S.loginWho = who; render(); }
      catch { $("#rerr").textContent = "Código de recuperação incorreto."; }
    };
  },
});
CHG.restore = async el => {
  const file = el.files[0]; if (!file) return;
  try {
    const v = JSON.parse(await file.text()); if (!v.slots || !v.data) throw 0;
    const go_ = () => { Vault.write(v); toast("Backup carregado. Entre com sua senha."); render(); };
    Vault.read() ? confirmModal("Substituir o cofre deste aparelho?", "O cofre atual deste navegador será trocado pelo backup.", "Substituir", go_, true) : go_();
  } catch { toast("Arquivo de backup inválido.", {bad: true}); }
};
function showRecovery(code) {
  const m = openModal(`${mhead("Guarde o código de recuperação")}<p class="muted">Se um de vocês esquecer a senha, este código permite criar uma nova. Anote em papel ou num gerenciador de senhas. Ele não aparece de novo.</p>
    <div class="glass" style="border-radius:16px;padding:18px;text-align:center;font:700 20px/1.3 ui-monospace,Consolas,monospace;letter-spacing:.06em;word-break:break-all" id="rcode">${esc(code)}</div>
    <div class="foot"><button class="btn" data-act="copy-rec">${icon("download")} Copiar</button><button class="btn primary" data-act="close-modal">Já guardei</button></div>`, {sticky: true});
  m.dataset.code = code;
}
ACT["copy-rec"] = () => { const c = $("#rcode").textContent; navigator.clipboard?.writeText(c).then(() => toast("Código copiado."), () => toast("Selecione e copie o código.")); };
function askNewPassword(who, first) {
  const m = openModal(`${mhead(first ? `Bem-vinda, ${userName(S.d, who)}!` : "Trocar minha senha")}${first ? `<p class="muted">Crie uma senha só sua. Daqui pra frente ninguém mais precisa saber a senha provisória.</p>` : ""}
    <label class="f">Nova senha<input type="password" id="np1" autocomplete="new-password"></label><label class="f">Repita<input type="password" id="np2" autocomplete="new-password"></label>
    <div id="nerr" class="bad small"></div><div class="foot">${first ? "" : `<button class="btn" data-act="close-modal">Cancelar</button>`}<button class="btn primary" id="nok">Salvar senha</button></div>`, {sticky: first});
  m.querySelector("#nok").onclick = async () => {
    const a = $("#np1").value, pr = pwProblem(a); if (pr) return $("#nerr").textContent = pr; if (a !== $("#np2").value) return $("#nerr").textContent = "As senhas não conferem.";
    if (S.demo) { closeModal(); return toast("No modo exemplo a senha não é salva."); }
    const raw = await rawKey(); S.vault.slots[who] = {...(await wrapFor(raw, a)), nome: userName(S.d, who)}; Vault.write(S.vault);
    closeModal(); await commit(first ? `${userName(S.d, who)} criou a própria senha` : "Trocou a senha", () => {}, {quiet: true}); toast("Senha salva.");
  };
}
/* a chave do casal só existe em memória; para reembrulhar pedimos de novo o slot já aberto */
async function rawKey() { if (S._raw) return S._raw; throw new Error("Chave indisponível"); }
