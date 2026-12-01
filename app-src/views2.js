/* ============================================================
   Telas: importar extratos e faturas, faturas, contas e cartões
   ============================================================ */
const nextDueYM = c => { const day = +todayISO().slice(8, 10); return day <= (num(c.vence) || 10) ? curYM() : addMonths(curYM(), 1); };
function impState(d) {
  if (!S.imp) S.imp = {tipo: "extrato", dono: S.me || "u1", alvo: "__auto", fatura: "", rows: null, files: []};
  const I = S.imp, isCard = I.tipo === "fatura", list = isCard ? d.cartoes : d.contas, mine = list.filter(x => x.dono === I.dono);
  if (isCard ? !list.some(x => x.id === I.alvo) : I.alvo !== "__auto" && !list.some(x => x.id === I.alvo)) I.alvo = isCard ? ((mine[0] || list[0] || {}).id || "") : "__auto";
  if (isCard && I.alvo && !I.fatura) I.fatura = nextDueYM(d.cartoes.find(c => c.id === I.alvo));
  return I;
}
V.importar = d => {
  const I = impState(d), isCard = I.tipo === "fatura", list = isCard ? d.cartoes : d.contas;
  if (I.rows) return importPreview(d, I);
  const hist = [...d.imports].sort((a, b) => (b.em || "").localeCompare(a.em || "")).slice(0, 12);
  const banks = d.users.map(u => [u, d.contas.filter(c => c.dono === u.id)]);
  return head("Importar extratos e faturas", "Extratos de todos os bancos de vocês dois e faturas dos cartões. O app separa por conta, define a categoria e mostra o que cada um gastou.") +
  `<div class="cols"><div>${panel(`${icon("upload")} O que você vai importar`, `
    <div class="seg" style="margin-bottom:14px"><button data-act="imp-tipo" data-v="extrato" class="${!isCard ? "on" : ""}">${icon("bank")} Extratos das contas</button><button data-act="imp-tipo" data-v="fatura" class="${isCard ? "on" : ""}">${icon("receipt")} Fatura do cartão</button></div>
    <div class="form2">
      <label class="f">De quem é<select data-chg="imp-dono">${d.users.map(u => `<option value="${u.id}" ${I.dono === u.id ? "selected" : ""}>${esc(u.nome)}</option>`).join("")}</select></label>
      <label class="f">${isCard ? "Cartão" : "Conta"}<select data-chg="imp-alvo">${isCard ? "" : `<option value="__auto" ${I.alvo === "__auto" ? "selected" : ""}>Descobrir pelo arquivo (vários bancos)</option>`}${list.map(x => `<option value="${x.id}" ${I.alvo === x.id ? "selected" : ""}>${esc(x.nome)} · ${esc(userName(d, x.dono))}</option>`).join("")}<option value="__new">+ Cadastrar ${isCard ? "cartão" : "conta"}</option></select></label>
      ${isCard ? `<label class="f">Fatura com vencimento em<input type="month" value="${esc(I.fatura)}" data-chg="imp-fat"></label>` : ""}
      <label class="f">Senha do PDF (se tiver)<input type="password" autocomplete="off" placeholder="Só para PDF protegido" data-chg="imp-pw" value="${esc(I.pw || "")}"></label>
    </div>
    ${isCard && !list.length ? `<div class="note warn" style="margin-bottom:12px">Cadastre o cartão primeiro. É rapidinho.</div>` : ""}
    <label class="drop" data-drop><input type="file" multiple accept=".ofx,.qfx,.csv,.txt,.pdf" hidden data-chg="imp-file">${icon("upload")}<b>Arraste os arquivos aqui ou toque para escolher</b><span class="small">${isCard ? "Fatura em PDF, CSV ou OFX. Parcelas como 03/10 são reconhecidas sozinhas." : "Pode mandar vários de uma vez, de bancos diferentes (Nubank, Inter, Itaú…). Cada arquivo vai para a conta certa, e se a conta não existir o app cria."}</span></label>
    <div id="imperr" class="bad small" style="margin-top:10px"></div>`)}
    ${panel(`${icon("bank")} Bancos de cada um`, banks.map(([u, cs]) => `<div class="row"><div class="left">${uAvatar(d, u.id, 1)}<div style="min-width:0"><div class="n">${esc(u.nome)}</div><div class="d">${cs.length ? cs.map(c => esc(c.banco || c.nome)).join(", ") : "Nenhuma conta ainda"}</div></div></div><div class="a small">${cs.length} conta(s)</div></div>`).join(""))}</div>
  <div>${panel(`${icon("info")} Como baixar do banco`, `<div class="small muted" style="line-height:1.6">
    <p style="margin-top:0"><b style="color:var(--text)">Extrato:</b> no app ou site do banco, abra o extrato, escolha o período e procure Exportar ou Compartilhar. Prefira <b style="color:var(--text)">OFX</b> (também chamado Money ou Quicken). CSV e PDF também servem.</p>
    <p><b style="color:var(--text)">Fatura:</b> em Cartão, abra a fatura fechada e baixe o PDF ou o CSV. Se o PDF pedir senha, digite ao lado.</p>
    <p style="margin-bottom:0">Importou duas vezes? Não tem problema, os repetidos são ignorados.</p></div>`)}
    ${panel(`${icon("clock")} Importações recentes`, hist.length ? hist.map(i => `<div class="row"><div class="left">${uAvatar(d, i.dono, 1)}<div style="min-width:0"><div class="n">${esc(i.nome)}</div><div class="d">${i.tipo === "fatura" ? "Fatura " + esc(ymLabel(i.fatura || "")) : "Extrato " + esc(((d.contas.find(c => c.id === i.conta) || {}).nome) || "")} · ${i.qtd} itens · ${esc(fmtDate(i.em))}</div></div></div><div class="right"><button class="btn small ghost danger" data-act="imp-undo" data-id="${i.id}" title="Remover os lançamentos desta importação">${icon("trash")}</button></div></div>`).join("") : empty("Nenhuma importação ainda."))}</div></div>`;
};
Object.assign(ACT, {
  "imp-tipo": a => { S.imp.tipo = a.dataset.v; S.imp.alvo = a.dataset.v === "fatura" ? "" : "__auto"; S.imp.fatura = ""; render(); },
  "imp-cancel": () => { S.imp.rows = null; render(); },
  "imp-all": a => { const on = a.dataset.v === "1"; S.imp.rows.forEach(r => r.sel = on && !r.dup); render(); },
  "imp-undo": a => { const i = S.d.imports.find(x => x.id === a.dataset.id); confirmModal("Desfazer esta importação?", `Remove os ${i.qtd} lançamentos de "${i.nome}".`, "Remover", () => commit(`Desfez a importação "${i.nome}"`, d => { d.txs = d.txs.filter(t => t.imp !== i.id); d.imports = d.imports.filter(x => x.id !== i.id); }), true); },
  "imp-go": () => importCommit(),
});
Object.assign(CHG, {
  "imp-dono": el => { S.imp.dono = el.value; if (S.imp.tipo === "fatura") { S.imp.alvo = ""; S.imp.fatura = ""; } render(); },
  "imp-alvo": el => { if (el.value === "__new") return S.imp.tipo === "fatura" ? cardForm(null, c => { S.imp.alvo = c.id; }) : accountForm(null, c => { S.imp.alvo = c.id; }); S.imp.alvo = el.value; S.imp.fatura = ""; render(); },
  "imp-fat": el => { S.imp.fatura = el.value; },
  "imp-pw": el => { S.imp.pw = el.value; },
  "imp-file": el => handleFiles([...el.files]),
  "imp-sel": el => { S.imp.rows[+el.dataset.i].sel = el.checked; updImpSummary(); },
  "imp-cat": el => { const r = S.imp.rows[+el.dataset.i]; r.cat = el.value; r.auto = false; const mk = merchantKey(r.desc); S.imp.rows.forEach(x => { if (x !== r && x.auto && merchantKey(x.desc) === mk) { x.cat = el.value; x.auto = false; } }); render(); },
  "imp-resp": el => { S.imp.rows[+el.dataset.i].resp = el.value; },
  "imp-facc": el => { S.imp.files[+el.dataset.i].alvo = el.value; },
});
["dragover", "dragleave", "drop"].forEach(ev => document.addEventListener(ev, e => {
  const z = e.target.closest?.("[data-drop]"); if (!z) return; e.preventDefault();
  z.classList.toggle("over", ev === "dragover"); if (ev === "drop") handleFiles([...e.dataTransfer.files]);
}));
/* acha a conta da pessoa para o banco do arquivo; se não houver, sugere criar */
function guessAccount(d, dono, banco) {
  const mine = d.contas.filter(c => c.dono === dono), b = norm(banco);
  if (b) { const c = mine.find(c => norm(c.banco + " " + c.nome).includes(b) || (c.banco && b.includes(norm(c.banco)))); if (c) return c.id; return "new:" + banco; }
  return mine.length === 1 ? mine[0].id : mine.length ? mine[0].id : "new:";
}
async function handleFiles(files) {
  const d = S.d, I = S.imp, isCard = I.tipo === "fatura", err = m => { const el = $("#imperr"); if (el) el.textContent = m; };
  if (!files.length) return; if (isCard && !I.alvo) return err("Cadastre o cartão antes de importar.");
  if (isCard && !/^\d{4}-\d{2}$/.test(I.fatura || "")) return err("Escolha o mês de vencimento da fatura.");
  err("Lendo os arquivos…");
  const per = [];
  for (const f of files) {
    try { const r = await readFile(f, {isCard, ano: (I.fatura || curYM()).slice(0, 4), pdfPassword: I.pw || undefined}); per.push({f, r}); }
    catch (e) { return err(`${f.name}: ${e.message}`); }
  }
  if (!per.some(x => x.r.length)) return err("Não encontrei lançamentos nesses arquivos. Se for PDF escaneado (foto), não dá para ler. Tente o CSV ou OFX.");
  const existing = new Set(d.txs.map(txKey)), seen = new Set(), known = new Set(d.txs.map(t => merchantKey(t.desc)));
  I.files = per.map(({f, r}) => ({name: f.name, banco: r.banco || "", saldo: r.saldo ?? null, n: r.length, alvo: isCard ? I.alvo : I.alvo !== "__auto" ? I.alvo : guessAccount(d, I.dono, r.banco)}));
  I.rows = per.flatMap(({r}, fi) => r.map(x => {
    const desc = String(x.desc || "").replace(/\s+/g, " ").trim().slice(0, 140) || "Sem descrição", valor = round2(x.valor);
    const parc = isCard ? detectParcela(desc) : null, cat = categorize(desc, valor, d.regras);
    const t = {data: x.data, desc, valor, cat, parc, dono: I.dono, fi};
    const k = txKey(t), dup = existing.has(k) || seen.has(k); seen.add(k);
    return {...t, auto: true, resp: SHARED_CATS.has(cat) ? CASAL : I.dono, dup, sel: !dup, novoLugar: valor < 0 && !known.has(merchantKey(desc)) && !(parc && parc.n > 1)};
  })).sort((a, b) => a.data.localeCompare(b.data));
  I.card = isCard ? (d.cartoes.find(c => c.id === I.alvo) || {}).nome : ""; render(); window.scrollTo(0, 0);
}
function updImpSummary() { const el = $("#impsum"); if (el) el.innerHTML = impSummary(S.imp); }
function impSummary(I) {
  const sel = I.rows.filter(r => r.sel), out = -sum(sel.filter(r => r.valor < 0 && !NOT_SPENDING.has(r.cat)), r => r.valor), inn = sum(sel.filter(r => r.valor > 0 && !NOT_SPENDING.has(r.cat)), r => r.valor);
  const semCat = sel.filter(r => r.valor < 0 && r.cat === "Outros").length;
  return `<div class="grid">${kpi("Selecionados", `${sel.length} de ${I.rows.length}`, `${I.rows.filter(r => r.dup).length} repetido(s) ignorado(s)`, "check")}
    ${kpi(I.tipo === "fatura" ? "Total da fatura" : "Gastos", brl(out), I.tipo === "fatura" ? "" : `Entradas: ${brl(inn)}`, "trend_down")}
    ${kpi("Categorizados sozinhos", `${sel.length - semCat} de ${sel.length}`, semCat ? `${semCat} ficaram em "Outros": ajuste se quiser` : "Todos com categoria", "spark", semCat ? "warn" : "good")}
    ${kpi(I.tipo === "fatura" ? "Parcelados" : "Lugares novos", I.tipo === "fatura" ? String(sel.filter(r => r.parc).length) : String(sel.filter(r => r.novoLugar).length), I.tipo === "fatura" ? brl(-sum(sel.filter(r => r.parc), r => r.valor)) : "Nunca apareceram antes", I.tipo === "fatura" ? "layers" : "spark")}</div>`;
}
function importPreview(d, I) {
  const isCard = I.tipo === "fatura", rows = I.rows, mine = d.contas.filter(c => c.dono === I.dono), others = d.contas.filter(c => c.dono !== I.dono);
  const accSel = (f, i) => `<select class="inp" style="margin:0;max-width:280px" data-chg="imp-facc" data-i="${i}" aria-label="Conta do arquivo">${f.alvo.startsWith("new:") ? `<option value="${esc(f.alvo)}" selected>+ Criar conta ${esc(f.banco || "nova")} de ${esc(userName(d, I.dono))}</option>` : `<option value="new:${esc(f.banco)}">+ Criar conta ${esc(f.banco || "nova")}</option>`}${[...mine, ...others].map(c => `<option value="${c.id}" ${f.alvo === c.id ? "selected" : ""}>${esc(c.nome)} · ${esc(userName(d, c.dono))}</option>`).join("")}</select>`;
  return head(isCard ? `Fatura ${esc(I.card)} · ${esc(ymLabel(I.fatura))}` : `Conferir ${I.files.length > 1 ? I.files.length + " extratos" : "extrato"}`, `${esc(userName(d, I.dono))}. As categorias já foram definidas. Confira, ajuste se precisar e diga o que é do casal.`, `<div class="btns"><button class="btn" data-act="imp-cancel">Cancelar</button><button class="btn primary" data-act="imp-go">${icon("check")} Importar</button></div>`) +
  `<div id="impsum">${impSummary(I)}</div>` +
  (!isCard ? panel(`${icon("bank")} Cada arquivo vai para`, I.files.map((f, i) => `<div class="row"><div class="left">${avatar(f.banco || f.name)}<div style="min-width:0"><div class="n">${esc(f.name)}</div><div class="d">${f.banco ? "Banco identificado: " + esc(f.banco) : "Banco não identificado"} · ${f.n} lançamento(s)${f.saldo != null ? " · saldo " + esc(brl(f.saldo)) : ""}</div></div></div><div class="right">${accSel(f, i)}</div></div>`).join("")) : "") +
  panel("", `<div class="btns" style="margin-bottom:8px"><button class="btn small" data-act="imp-all" data-v="1">Marcar todos</button><button class="btn small" data-act="imp-all" data-v="0">Desmarcar todos</button></div>
  <div class="scroll"><table class="resp"><thead><tr><th class="c-chk"></th><th>Descrição</th><th>Data</th><th>Categoria</th><th>De quem</th><th class="num">Valor</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.sel ? "sel" : ""}">
    <td class="c-chk"><input type="checkbox" data-chg="imp-sel" data-i="${i}" ${r.sel ? "checked" : ""} aria-label="Importar"></td>
    <td class="c-main"><label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" class="hide-d" data-chg="imp-sel" data-i="${i}" ${r.sel ? "checked" : ""} style="margin-top:3px;width:18px;height:18px;accent-color:#5EEAD4"><span><span class="tx-desc">${esc(r.desc)}</span><span class="tx-meta">${!isCard && I.files.length > 1 ? chip(I.files[r.fi].banco || I.files[r.fi].name.slice(0, 18)) : ""}${r.dup ? chip("já importado", "", "dup") : ""}${r.parc ? chip(`parcela ${r.parc.n}/${r.parc.t}`, "", "parc") : ""}${r.novoLugar ? chip("lugar novo", "", "new") : ""}${r.valor < 0 && r.cat === "Outros" ? chip("sem categoria", "", "dup") : ""}</span></span></label></td>
    <td class="c-sub">${esc(fmtDate(r.data))}</td>
    <td class="c-act"><select data-chg="imp-cat" data-i="${i}" aria-label="Categoria">${CATS.map(c => `<option ${c === r.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <select data-chg="imp-resp" data-i="${i}" class="hide-d" aria-label="De quem">${ownerOpts(d).map(([k, n]) => `<option value="${k}" ${r.resp === k ? "selected" : ""}>${k === CASAL ? "Casal" : esc(n)}</option>`).join("")}</select></td>
    <td class="hide-m"><select data-chg="imp-resp" data-i="${i}" aria-label="De quem">${ownerOpts(d).map(([k, n]) => `<option value="${k}" ${r.resp === k ? "selected" : ""}>${k === CASAL ? "Casal" : esc(n)}</option>`).join("")}</select></td>
    <td class="num c-val ${r.valor > 0 ? "good" : ""}">${esc(brl(r.valor))}</td></tr>`).join("")}</tbody></table></div>`) +
  `<div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-act="imp-cancel">Cancelar</button><button class="btn primary" data-act="imp-go">${icon("check")} Importar selecionados</button></div>`;
}
function importCommit() {
  const I = S.imp, sel = I.rows.filter(r => r.sel); if (!sel.length) return toast("Nada selecionado.", {bad: true});
  const isCard = I.tipo === "fatura", dono = I.dono, created = [];
  commit(`Importou ${sel.length} lançamento(s) de ${I.files.map(f => f.name).join(", ").slice(0, 80)}`, d => {
    I.files.forEach((f, fi) => {
      const rs = sel.filter(r => r.fi === fi); if (!rs.length) return;
      let alvo = f.alvo;
      if (!isCard && alvo.startsWith("new:")) { const banco = alvo.slice(4) || "Banco", c = {id: uid(), nome: `${banco} ${userName(d, dono)}`, banco, dono, saldo: f.saldo ?? 0, saldoData: todayISO()}; d.contas.push(c); created.push(c.nome); alvo = c.id; f.alvo = c.id; }
      const id = uid(), total = -sum(rs.filter(r => r.valor < 0 && !NOT_SPENDING.has(r.cat)), r => r.valor);
      d.imports.push({id, tipo: I.tipo, nome: f.name.slice(0, 80), banco: f.banco, dono, em: todayISO(), qtd: rs.length, total: round2(total), novos: rs.filter(r => r.novoLugar).length, ...(isCard ? {cartao: alvo, fatura: I.fatura} : {conta: alvo})});
      for (const r of rs) { const t = {id: uid(), data: r.data, desc: r.desc, valor: r.valor, cat: r.cat, dono: r.dono, imp: id}; if (r.resp !== (SHARED_CATS.has(r.cat) ? CASAL : r.dono)) t.resp = r.resp; if (r.parc) t.parc = r.parc; if (isCard) { t.cartao = alvo; t.fatura = I.fatura; } else t.conta = alvo; d.txs.push(t); }
      if (!isCard && f.saldo != null) { const c = d.contas.find(x => x.id === alvo); if (c) { c.saldo = f.saldo; c.saldoData = todayISO(); } }
    });
    if (!isCard) sel.forEach(r => { if (!r.auto) { const mk = merchantKey(r.desc); if (mk) d.regras[mk] = r.cat; } });
  }, {quiet: true});
  if (isCard) { S.card = I.alvo; S.fatYm = I.fatura; }
  S.imp.rows = null; importSummary(sel, created, isCard, dono);
}
/* resumo logo depois de importar: o que foi gasto e onde */
function importSummary(sel, created, isCard, dono) {
  const d = S.d, gastos = sel.filter(r => r.valor < 0 && !NOT_SPENDING.has(r.cat)), tot = -sum(gastos, r => r.valor), cats = {};
  gastos.forEach(r => cats[r.cat] = (cats[r.cat] || 0) - r.valor);
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]), outros = gastos.filter(r => r.cat === "Outros").length, ms = [...new Set(sel.map(r => r.data.slice(0, 7)))].sort();
  S.ym = ms[ms.length - 1]; go(isCard ? "faturas" : "gastos");
  openModal(`${mhead("Importação concluída")}<p class="muted" style="margin-top:0">${sel.length} lançamento(s) de ${esc(ms.map(ymLabel).join(", "))}. ${sel.length - outros} já com categoria definida${outros ? `, ${outros} em "Outros"` : ""}.${created.length ? ` Contas criadas: ${esc(created.join(", "))}.` : ""}</p>
    <div class="kpi glass" style="margin-bottom:12px"><div class="top"><div class="ic">${icon("trend_down")}</div>Gastos nesses arquivos</div><div class="v">${esc(brl(tot))}</div></div>
    ${top.slice(0, 6).map(([c, v]) => `<div class="brow"><div class="bt"><b>${esc(c)}</b><span>${esc(brl(v))}</span></div><div class="btrack">${bar(tot ? v / tot : 0, CAT_COLOR[c])}</div></div>`).join("")}
    ${isCard ? "" : salaryBox(d, dono, sel)}
    <div class="foot">${outros ? `<button class="btn" data-act="see-outros">Revisar "Outros"</button>` : ""}<button class="btn primary" data-act="close-modal">${isCard ? "Ver a fatura" : "Ver gastos de cada um"}</button></div>`);
}
ACT["see-outros"] = () => { S.flt = {cat: "Outros", all: true}; closeModal(); go("lancamentos"); };

/* ---------- faturas ---------- */
V.faturas = d => {
  if (!d.cartoes.length) return head("Faturas", "Cada fatura com parcelamentos, compras novas e o que já está comprometido.") + empty("Nenhum cartão cadastrado.", "Cadastre os cartões dele e dela para acompanhar as faturas.", `<button class="btn primary" data-act="card-new">${icon("plus")} Cadastrar cartão</button>`);
  const c = d.cartoes.find(x => x.id === S.card) || d.cartoes[0]; S.card = c.id;
  const ym = S.fatYm || (S.fatYm = faturaDe(c, todayISO())), inv = invoice(d, c.id, ym), fut = futureInstallments(d, CASAL);
  const proj = (fut[ym] || []).filter(x => x.cartao === c.id), projTot = sum(proj, x => x.valor), total = inv.total + (inv.imp ? 0 : projTot);
  const delta = inv.prev ? (total - inv.prev) / inv.prev : 0, paid = bills(d, ym, CASAL).find(b => b.id === "card_" + c.id);
  const next6 = Array.from({length: 6}, (_, k) => addMonths(ym, k + 1)), nextVals = next6.map(m => sum((fut[m] || []).filter(x => x.cartao === c.id), x => x.valor));
  const cats = byCat(d, CASAL, null, inv.compras);
  return head("Faturas", `${esc(c.nome)} · ${esc(userName(d, c.dono))} · vence dia ${num(c.vence) || "?"}`, `<div class="btns"><div class="seg">${d.cartoes.map(x => `<button data-act="fat-card" data-id="${x.id}" class="${x.id === c.id ? "on" : ""}"><span class="dot" style="background:${CARDG[hash(x.id) % CARDG.length][1]}"></span>${esc(x.nome)}</button>`).join("")}</div>${monthNav(ym, "fat-ym")}</div>`) +
  `<div class="hero glass"><div class="hero-grid"><div>
    <span class="status ${paid && paid.pago ? "ok" : ym < curYM() ? "falta" : "apertado"}">${icon(paid && paid.pago ? "check" : "clock")} ${paid && paid.pago ? "Paga" : ym < curYM() ? "Sem pagamento registrado" : inv.imp ? "Fatura importada" : "Em aberto (parcial)"}</span>
    <div class="lbl" style="margin-top:12px">Fatura de ${esc(ymLong(ym))}</div><div class="val">${esc(brl(total))}</div>
    <div class="expl">${inv.prev ? `${delta >= 0 ? "Subiu" : "Caiu"} <b class="${delta > .05 ? "bad" : "good"}">${pct(Math.abs(delta))}</b> em relação à anterior (${esc(brl(inv.prev))}).` : "Primeira fatura registrada deste cartão."}${!inv.imp && projTot ? ` Inclui ${esc(brl(projTot))} de parcelas previstas.` : ""}</div>
    <div class="pills"><div class="pill">Compras novas<b>${esc(brl0(inv.totNovos))}</b></div><div class="pill">Parcelas antigas<b>${esc(brl0(inv.totParc - sum(inv.parcelados.filter(t => t.parc.n === 1), t => -t.valor)))}</b></div><div class="pill">Itens<b>${inv.compras.length}</b></div><div class="pill">Próximo mês já tem<b>${esc(brl0(nextVals[0]))}</b></div></div>
  </div><div>${!inv.imp ? `<button class="btn primary" data-act="fat-import">${icon("upload")} Importar esta fatura</button>` : `<span class="chip">${icon("file")} ${esc(inv.imp.nome)}</span>`}</div></div></div>
  <div class="cols" style="margin-top:18px"><div>
    ${panel(`${icon("spark")} O que entrou de novo`, inv.novos.filter(t => t.valor < 0).length ? inv.novos.filter(t => t.valor < 0).sort((a, b) => a.valor - b.valor).map(t => `<div class="row"><div class="left">${avatar(prettyName(t.desc), CAT_COLOR[t.cat], 1)}<div style="min-width:0"><div class="n">${esc(t.desc)}</div><div class="d">${esc(fmtDate(t.data))} · ${esc(t.cat)}</div><div class="tx-meta">${t.parc ? chip(`1ª de ${t.parc.t} parcelas`, "", "parc") : ""}${inv.novosLugares.includes(t) ? chip("lugar novo", "", "new") : ""}${respOf(t) === CASAL ? chip("dividido", UCOL.casal) : ""}</div></div></div><div class="a">${esc(brl(-t.valor))}</div></div>`).join("") : empty("Nenhuma compra nova nesta fatura."))}
    ${panel(`${icon("layers")} Parcelamentos nesta fatura`, inv.parcelados.length || proj.length ? [...inv.parcelados.map(t => ({desc: t.desc, n: t.parc.n, t: t.parc.t, v: -t.valor})), ...(inv.imp ? [] : proj.map(x => ({desc: x.desc + " (prevista)", n: x.n, t: x.t, v: x.valor})))].sort((a, b) => b.v - a.v).map(x => `<div class="brow"><div class="bt"><span><b>${esc(x.desc)}</b> <span class="muted small">parcela ${x.n} de ${x.t}</span></span><b>${esc(brl(x.v))}</b></div><div class="btrack">${bar(x.n / x.t, "linear-gradient(90deg,#7DD3FC,#A78BFA)")}</div><div class="tiny muted">${x.t - x.n ? `Faltam ${x.t - x.n} parcela(s), ${esc(brl(x.v * (x.t - x.n)))} no total` : "Última parcela"}</div></div>`).join("") : empty("Sem compras parceladas nesta fatura."))}
  </div><div>
    ${panel(`${icon("calendar")} Já comprometido nas próximas faturas`, nextVals.some(v => v > 0) ? groupedBars(next6.map(ymLabel), [{name: "Parcelas já contratadas", color: "#A78BFA", values: nextVals}], {h: 200}) + `<p class="small muted" style="margin:8px 0 0">Total: <b style="color:var(--text)">${esc(brl(sum(nextVals)))}</b> em parcelas que ainda vão cair neste cartão.</p>` : empty("Nada comprometido para os próximos meses."))}
    ${panel(`${icon("layers")} Por categoria`, cats.length ? donut(cats.map(x => [x.cat, x.v]), "Total", brl0(sum(cats, x => x.v)), n => CAT_COLOR[n]) : empty("Sem compras."))}
  </div></div>` +
  (inv.itens.length ? panel(`Todas as compras (${inv.itens.length})`, `<div class="scroll"><table class="resp"><thead><tr><th>Descrição</th><th>Data</th><th>Categoria</th><th class="num">Valor</th></tr></thead><tbody>${[...inv.itens].sort((a, b) => b.data.localeCompare(a.data)).map(t => txRow(d, t)).join("")}</tbody></table></div>`) : "");
};
Object.assign(ACT, {
  "fat-card": a => { S.card = a.dataset.id; S.fatYm = null; render(); },
  "fat-ym": a => { S.fatYm = addMonths(S.fatYm, +a.dataset.k); render(); },
  "fat-import": () => { S.imp = {tipo: "fatura", dono: S.d.cartoes.find(c => c.id === S.card).dono, alvo: S.card, fatura: S.fatYm, rows: null, files: []}; go("importar"); },
});

/* ---------- contas e cartões ---------- */
V.cartoes = d => {
  const v = S.view, contas = d.contas.filter(c => ownedBy(v, c.dono)), cards = d.cartoes.filter(c => ownedBy(v, c.dono));
  const st = cards.map(c => [c, cardStatus(d, c)]);
  return head("Contas e cartões", "Saldos das contas e quanto ainda cabe em cada cartão, já descontando as parcelas futuras.", viewSwitch(d)) +
  `<div class="grid">${kpi("Saldo nas contas", brl(sum(contas, c => num(c.saldo))), `${contas.length} conta(s)`, "bank")}${kpi("Limite total", brl(sum(st, x => x[1].limite)), `${cards.length} cartão(ões)`, "card")}${kpi("Limite livre", brl(sum(st, x => x[1].livre)), "Já tirando parcelas futuras", "wallet", sum(st, x => x[1].livre) < 0 ? "bad" : "good")}${kpi("Faturas abertas", brl(sum(st, x => x[1].aberta)), "Somando os cartões", "receipt")}</div>` +
  sec("Cartões", `<button class="btn small" data-act="card-new">${icon("plus")} Cartão</button>`) +
  (st.length ? `<div class="cardgrid">${st.map(([c, s]) => { const g = CARDG[hash(c.id) % CARDG.length]; return `<div>
    <div class="cc" style="background:linear-gradient(135deg,${g[0]},${g[1]})"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div class="bank">${esc(c.banco || "Cartão")}</div><div class="name">${esc(c.nome)}</div></div><button class="btn icon ghost" style="color:#fff" data-act="card-edit" data-id="${c.id}" aria-label="Editar cartão">${icon("edit")}</button></div>
      <div class="chipc"></div><div><div style="font-size:12px;opacity:.85">Fatura aberta (${esc(ymLabel(s.cur))})</div><div class="big">${esc(brl(s.aberta))}</div></div>
      <div style="display:flex;justify-content:space-between;font-size:12.5px;opacity:.9"><span>${esc(userName(d, c.dono))}</span><span>fecha ${num(c.fecha) || "?"} · vence ${num(c.vence) || "?"}</span></div></div>
    <div class="panel glass" style="margin-top:10px"><div class="bt small"><span class="muted">Usado ${pct(s.uso)}</span><span>Livre <b class="${s.livre < 0 ? "bad" : "good"}">${esc(brl(s.livre))}</b></span></div><div class="btrack">${bar(s.uso)}</div>
      <dl class="kv"><dt>Limite</dt><dd>${esc(brl(s.limite))}</dd><dt>Parcelas futuras</dt><dd>${esc(brl(s.futuro))}</dd><dt>Melhor dia de compra</dt><dd>dia ${s.melhorDia}</dd></dl>
      <div class="btns" style="margin-top:10px"><button class="btn small" data-act="fat-open" data-id="${c.id}">${icon("receipt")} Ver fatura</button></div></div></div>`; }).join("")}</div>` : empty("Nenhum cartão.", "Cadastre para ver limite livre e faturas.", `<button class="btn primary" data-act="card-new">${icon("plus")} Cadastrar cartão</button>`)) +
  sec("Contas bancárias", `<button class="btn small" data-act="acc-new">${icon("plus")} Conta</button>`) +
  (contas.length ? panel("", contas.map(c => `<div class="row"><div class="left">${avatar(c.banco || c.nome)}<div style="min-width:0"><div class="n">${esc(c.nome)}</div><div class="d">${esc(c.banco || "")} · ${esc(userName(d, c.dono))}${c.saldoData ? ` · saldo de ${esc(fmtDate(c.saldoData))}` : ""}</div></div></div><div class="right"><div class="a ${num(c.saldo) < 0 ? "bad" : ""}">${esc(brl(num(c.saldo)))}</div><button class="btn icon ghost" data-act="acc-edit" data-id="${c.id}" aria-label="Editar conta">${icon("edit")}</button></div></div>`).join("")) : empty("Nenhuma conta.", "Cadastre as contas dele e dela para importar extratos.", `<button class="btn primary" data-act="acc-new">${icon("plus")} Cadastrar conta</button>`));
};
function cardForm(c, after) {
  const d = S.d;
  formModal(c ? "Editar cartão" : "Novo cartão", [
    {k: "nome", l: "Nome do cartão", ph: "Ex.: Nubank", req: true}, {k: "banco", l: "Banco", ph: "Ex.: Nubank"},
    {k: "dono", l: "De quem", t: "select", opts: ownerOpts(d, false), def: S.me}, {k: "limite", l: "Limite total (R$)", t: "number"},
    {k: "fecha", l: "Dia que a fatura fecha", t: "number", step: "1", def: 1}, {k: "vence", l: "Dia do vencimento", t: "number", step: "1", def: 10}],
  c, v => { const id = c ? c.id : uid(); commit(c ? `Editou o cartão ${v.nome}` : `Cadastrou o cartão ${v.nome}`, d => { if (c) Object.assign(d.cartoes.find(x => x.id === id), v); else d.cartoes.push({id, ...v}); }); if (after) after({id}); },
  c ? {onDelete: () => confirmModal("Excluir cartão?", "Os lançamentos continuam, mas ficam sem cartão.", "Excluir", () => commit(`Excluiu o cartão ${c.nome}`, d => { d.cartoes = d.cartoes.filter(x => x.id !== c.id); d.txs.forEach(t => { if (t.cartao === c.id) delete t.cartao; }); }), true)} : {});
}
function accountForm(c, after) {
  const d = S.d;
  formModal(c ? "Editar conta" : "Nova conta", [
    {k: "nome", l: "Nome", ph: "Ex.: Conta Inter", req: true}, {k: "banco", l: "Banco", ph: "Ex.: Inter"},
    {k: "dono", l: "De quem", t: "select", opts: ownerOpts(d), def: S.me}, {k: "saldo", l: "Saldo atual (R$)", t: "number"}],
  c, v => { const id = c ? c.id : uid(); commit(c ? `Editou a conta ${v.nome}` : `Cadastrou a conta ${v.nome}`, d => { v.saldoData = todayISO(); if (c) Object.assign(d.contas.find(x => x.id === id), v); else d.contas.push({id, ...v}); }); if (after) after({id}); },
  c ? {onDelete: () => confirmModal("Excluir conta?", "Os lançamentos continuam, mas ficam sem conta.", "Excluir", () => commit(`Excluiu a conta ${c.nome}`, d => { d.contas = d.contas.filter(x => x.id !== c.id); d.txs.forEach(t => { if (t.conta === c.id) delete t.conta; }); }), true)} : {});
}
Object.assign(ACT, {
  "card-new": () => cardForm(null), "card-edit": a => cardForm(S.d.cartoes.find(c => c.id === a.dataset.id)),
  "acc-new": () => accountForm(null), "acc-edit": a => accountForm(S.d.contas.find(c => c.id === a.dataset.id)),
  "fat-open": a => { S.card = a.dataset.id; S.fatYm = null; go("faturas"); },
});
