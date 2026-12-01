/* ============================================================
   Telas: contas do mês, orçamento, dívidas, metas e CDB
   ============================================================ */
const whoLine = (d, x) => { const p = []; if (x.titular) p.push(`feita por ${esc(userName(d, x.titular))}`); p.push(x.resp === CASAL ? "do casal" : "de " + esc(userName(d, x.resp))); if (x.pagador) p.push(`<b style="color:${UCOL[x.pagador]}">${esc(userName(d, x.pagador))} paga</b>`); return p.join(" · "); };
const respOpts = d => ownerOpts(d).map(([k, n]) => [k, k === CASAL ? "Dos dois (dividir)" : "Só de " + n]);
const titOpts = d => [["", "Não informar"], ...ownerOpts(d, false).map(([k, n]) => [k, "No nome de " + n])];
const pagOpts = d => [["", "Quem marcar como pago"], ...ownerOpts(d, false).map(([k, n]) => [k, n + " paga sempre"])];
V.fixas = d => {
  const ym = S.ym || (S.ym = curYM()), v = S.view, bs = bills(d, ym, v), pago = sum(bs.filter(b => b.pago), b => b.valor), tot = sum(bs, b => b.valor);
  const sug = recurring(d, v).filter(r => !r.existe && r.cat !== "Supermercado" && r.cat !== "Restaurantes e delivery" && r.cat !== "Transporte").slice(0, 6);
  const fixList = d.fixas.filter(f => v === CASAL || viewShare(d, v, f.resp || CASAL) > 0);
  const kindIc = {fixa: "repeat", divida: "trend_down", fatura: "receipt"}, all = bills(d, ym, CASAL);
  const porPag = d.users.map(u => [u, sum(all.filter(b => b.pagador === u.id), b => b.total), sum(all.filter(b => b.pagador === u.id && !b.pago), b => b.total)]), semPag = sum(all.filter(b => !b.pagador), b => b.total);
  const group = S.fixGroup, rowB = b => `<div class="row"><div class="left">${tick(b.pago, "pay", b.id)}<div style="min-width:0"><div class="n">${esc(b.nome)}</div><div class="d">${icon(kindIc[b.kind])} Dia ${b.dia}${b.late ? ` · <span class="bad">atrasada</span>` : ""}${b.auto ? " · achada no extrato" : b.porQuem ? " · paga por " + esc(userName(d, b.porQuem)) : ""}${b.estimada ? " · valor previsto" : ""}</div><div class="d">${whoLine(d, b)}</div></div></div><div class="right"><div class="a">${esc(brl(b.valor))}</div>${b.kind === "fixa" ? `<button class="btn icon ghost" data-act="fix-edit" data-id="${b.id}" aria-label="Editar">${icon("edit")}</button>` : b.kind === "divida" ? `<button class="btn icon ghost" data-act="div-edit" data-id="${b.id.slice(4)}" aria-label="Editar">${icon("edit")}</button>` : ""}</div></div>`;
  const listHtml = !bs.length ? empty("Nenhuma conta neste mês.", "Cadastre aluguel, luz, internet, assinaturas…") : !group ? bs.map(rowB).join("") :
    [...d.users.map(u => [u.nome + " paga", bs.filter(b => b.pagador === u.id), UCOL[u.id]]), ["Sem responsável fixo", bs.filter(b => !b.pagador), UCOL.casal]].filter(g => g[1].length).map(([n, arr, c]) => `<div class="sec" style="margin:14px 0 4px"><span><span class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${c};margin-right:6px"></span>${esc(n)}</span><span>${esc(brl(sum(arr, b => b.valor)))}</span></div>` + arr.map(rowB).join("")).join("");
  return head("Contas e responsáveis", "Todas as contas do casal num lugar só: contas fixas, dívidas e faturas, com quem fez, de quem é e quem paga. As que aparecem no extrato são marcadas como pagas sozinhas.", `<div class="btns">${viewSwitch(d)}${monthNav(ym)}</div>`) +
  `<div class="grid">${kpi("Total do mês", brl(tot), `${bs.length} conta(s) · falta ${brl(tot - pago)}`, "calendar")}${porPag.map(([u, t, f]) => kpi(`${u.nome} paga`, brl(t), t ? (f ? `Falta pagar ${brl(f)}` : "Tudo pago") : "Nenhuma conta fixa no nome", "users")).join("")}${kpi("Sem responsável fixo", brl(semPag), semPag ? "Defina quem paga em cada conta" : "Todas têm responsável", "alert", semPag ? "warn" : "good")}</div>
  <div class="cols" style="margin-top:18px"><div>
    ${panel(`${icon("list")} Todas as contas de ${esc(ymLong(ym))}`, listHtml, `<span class="btns"><button class="btn small ${group ? "primary" : ""}" data-act="fix-group">${icon("users")} Por responsável</button><button class="btn small" data-act="fix-new">${icon("plus")} Conta</button></span>`)}
    ${sug.length ? panel(`${icon("spark")} Encontramos cobranças que se repetem`, `<p class="small muted" style="margin:0 0 6px">Apareceram em 2 meses ou mais nos extratos. Quer acompanhar como conta fixa?</p>` + sug.map(r => `<div class="row"><div class="left">${avatar(r.nome, CAT_COLOR[r.cat], 1)}<div style="min-width:0"><div class="n">${esc(r.nome)}</div><div class="d">${esc(r.cat)} · ${r.meses} meses · por volta do dia ${r.dia}</div></div></div><div class="right"><div class="a">${esc(brl(r.valor))}</div><button class="btn small" data-act="fix-sug" data-k="${esc(r.k)}">${icon("plus")} Adicionar</button></div></div>`).join("")) : ""}
  </div><div>
    ${panel(`${icon("calendar")} Calendário`, calendar(bs, ym))}
    ${panel(`${icon("repeat")} Todas as contas fixas (${fixList.length})`, fixList.length ? fixList.map(f => `<div class="row"><div class="left"><div style="min-width:0"><div class="n">${esc(f.nome)}${f.ativo === false ? ` <span class="chip">pausada</span>` : ""}</div><div class="d">Dia ${num(f.dia)} · ${esc(f.cat || "")}</div><div class="d">${whoLine(d, {titular: f.titular, resp: f.resp || CASAL, pagador: f.pagador})}</div></div></div><div class="right"><div class="a">${esc(brl(num(f.valor)))}</div><button class="btn icon ghost" data-act="fix-edit" data-id="${f.id}" aria-label="Editar">${icon("edit")}</button></div></div>`).join("") : empty("Nenhuma ainda."))}
  </div></div>`;
};
function fixForm(f, pre = {}) {
  const d = S.d;
  formModal(f ? "Editar conta fixa" : "Nova conta fixa", [
    {k: "nome", l: "Nome", ph: "Ex.: Aluguel", req: true}, {k: "valor", l: "Valor (R$)", t: "number", req: true},
    {k: "dia", l: "Dia do vencimento", t: "number", step: "1", def: 10}, {k: "cat", l: "Categoria", t: "select", opts: catOpts(), def: "Contas da casa"},
    {k: "titular", l: "Em nome de quem está", t: "select", opts: titOpts(d), def: ""}, {k: "resp", l: "De quem é a conta", t: "select", opts: respOpts(d), def: CASAL},
    {k: "pagador", l: "Responsável fixo por pagar", t: "select", opts: pagOpts(d), def: "", help: "Fica guardado e aparece na lista de quem paga."},
    {k: "fim", l: "Termina em (opcional)", t: "month"}, {k: "busca", l: "Palavra que aparece no extrato (opcional)", ph: "Ex.: ENEL", full: true, help: "Ajuda a marcar como paga sozinha."},
    {k: "ativo", l: "Ativa", t: "check", def: true}],
  f || pre, v => { const id = f ? f.id : uid(); commit(f ? `Editou a conta ${v.nome}` : `Cadastrou a conta fixa ${v.nome}`, d => { if (f) Object.assign(d.fixas.find(x => x.id === id), v); else d.fixas.push({id, ...v}); }); },
  f ? {onDelete: () => commit(`Excluiu a conta ${f.nome}`, d => { d.fixas = d.fixas.filter(x => x.id !== f.id); })} : {});
}
Object.assign(ACT, {
  "fix-new": () => fixForm(null), "fix-group": () => { S.fixGroup = !S.fixGroup; render(); }, "fix-edit": a => fixForm(S.d.fixas.find(f => f.id === a.dataset.id)),
  "fix-sug": a => { const r = recurring(S.d, CASAL).find(x => x.k === a.dataset.k); if (r) fixForm(null, {nome: r.nome, valor: r.valor, dia: r.dia, cat: r.cat, resp: SHARED_CATS.has(r.cat) ? CASAL : r.dono, busca: r.k.split(" ")[0], ativo: true}); },
  pay: a => {
    const id = a.dataset.id, ym = S.page === "fixas" ? (S.ym || curYM()) : curYM(), b = bills(S.d, ym, CASAL).find(x => x.id === id); if (!b) return;
    commit(b.pago ? `Desmarcou ${b.nome} como paga` : `Marcou ${b.nome} como paga`, d => { d.pagos[ym] = d.pagos[ym] || {}; d.pagos[ym][id] = b.pago ? false : {por: b.pagador || S.me, em: todayISO()}; }, {quiet: true});
  },
});

/* ---------- orçamento ---------- */
V.orcamento = d => {
  const ym = S.ym || (S.ym = curYM()), v = S.view, bs = budgetStatus(d, v, ym), withLim = bs.filter(b => b.limite > 0), renda = viewIncome(d, v);
  const totLim = sum(withLim, b => b.limite), totG = sum(withLim, b => b.gasto), avg = catAvg(d, v);
  const needs = sum(Object.entries(avg.porCat).filter(([c]) => NEEDS.has(c)), x => x[1]), wants = avg.total - needs;
  const rule = renda ? [["Necessidades", needs / renda, .5, "#7DD3FC"], ["Desejos", wants / renda, .3, "#F9A8D4"], ["Guardar", Math.max(0, 1 - avg.total / renda), .2, "#5EEAD4"]] : [];
  return head("Orçamento", "Um limite por categoria. A marca branca mostra onde vocês deveriam estar hoje.", `<div class="btns">${viewSwitch(d)}${monthNav(ym)}</div>`) +
  `<div class="grid">${kpi("Limites somados", brl(totLim), `${withLim.length} categoria(s)`, "target")}${kpi("Gasto nessas categorias", brl(totG), totLim ? pct(totG / totLim) + " do limite" : "", "wallet", totG > totLim && totLim ? "bad" : "")}${kpi("Vão estourar", String(bs.filter(b => b.estouro).length), bs.filter(b => b.estouro).map(b => b.cat).slice(0, 2).join(", ") || "Nenhuma", "alert", bs.some(b => b.estouro) ? "warn" : "good")}${kpi("Média de gastos", brl(avg.total), avg.meses.length ? `Últimos ${avg.meses.length} mês(es)` : "Sem histórico ainda", "chart")}</div>
  <div class="cols" style="margin-top:18px"><div>${panel(`${icon("target")} Categorias`, bs.length ? bs.map(b => `<div class="brow"><div class="bt"><span><b>${esc(b.cat)}</b> <span class="muted small">média ${esc(brl0(b.media))}</span></span><span class="small"><b>${esc(brl(b.gasto))}</b> de <input class="binp" inputmode="decimal" data-chg="orc" data-cat="${esc(b.cat)}" value="${num(d.orc[b.cat]) || ""}" placeholder="sem limite" aria-label="Limite de ${esc(b.cat)}"></span></div>
    ${b.limite ? `<div class="btrack">${bar(b.uso)}${ym === curYM() ? `<div class="pace" style="left:${(b.pace * 100).toFixed(1)}%"></div>` : ""}</div><div class="tiny ${b.estouro ? "warn" : "muted"}">${b.estouro ? `No ritmo atual vai a ${esc(brl(b.previsto))}` : `Sobram ${esc(brl(b.limite - b.gasto))}`}</div>` : `<div class="tiny muted">Sugestão: ${esc(brl0(b.sugestao))} (média menos 10%)</div>`}</div>`).join("") : empty("Sem gastos para orçar ainda.", "Importe extratos ou lance gastos."), bs.length ? `<button class="btn small" data-act="orc-sug">${icon("spark")} Usar sugestões</button>` : "")}</div>
  <div>${panel(`${icon("scale")} Regra 50 / 30 / 20`, rule.length ? `<p class="small muted" style="margin:0 0 10px">Até 50% da renda em necessidades, até 30% em desejos e pelo menos 20% guardados.</p>` + rule.map(([n, p, alvo, c]) => `<div class="brow"><div class="bt"><b>${n}</b><span class="small"><b class="${(n === "Guardar" ? p < alvo : p > alvo) ? "warn" : "good"}">${pct(p)}</b> <span class="muted">ideal ${n === "Guardar" ? "≥" : "≤"} ${pct(alvo)}</span></span></div><div class="btrack">${bar(p, c)}</div></div>`).join("") : empty("Informe a renda em Acerto do casal."))}
    ${panel(`${icon("chart")} Média por categoria`, Object.keys(avg.porCat).length ? donut(Object.entries(avg.porCat).sort((a, b) => b[1] - a[1]), "Média mensal", brl0(avg.total), n => CAT_COLOR[n]) : empty("Sem histórico."))}</div></div>`;
};
CHG.orc = el => { const v = num(parseNum(el.value)), c = el.dataset.cat; commit(v ? `Limite de ${c}: ${brl0(v)}` : `Tirou o limite de ${c}`, d => { if (v) d.orc[c] = v; else delete d.orc[c]; }, {quiet: true}); };
ACT["orc-sug"] = () => { const bs = budgetStatus(S.d, CASAL, curYM()).filter(b => !b.limite && b.sugestao > 0 && !/Outras|Transfer|Empr/.test(b.cat)); if (!bs.length) return toast("Todas as categorias já têm limite."); commit(`Criou ${bs.length} limite(s) pela média`, d => bs.forEach(b => d.orc[b.cat] = b.sugestao)); };

/* ---------- dívidas ---------- */
V.dividas = d => {
  const v = S.view, ds = d.dividas.filter(x => v === CASAL || viewShare(d, v, debtResp(x)) > 0), tot = sum(ds, x => num(x.saldo)), parc = sum(ds, x => num(x.parcela)), renda = viewIncome(d, v);
  const jm = tot ? sum(ds, x => num(x.saldo) * num(x.jurosMes)) / tot : 0;
  const base = payoff(ds, 0, S.divMethod), plan = payoff(ds, num(S.divExtra), S.divMethod), saved = Math.max(0, base.juros - plan.juros);
  const labels = plan.serie.map((_, i) => ymLabel(addMonths(curYM(), i + 1)));
  return head("Dívidas", "Empréstimos, financiamentos, acordos e o plano para quitar mais rápido e pagando menos juros.", viewSwitch(d)) +
  `<div class="grid">${kpi("Total devido", brl(tot), `${ds.length} dívida(s)`, "trend_down", tot ? "warn" : "good")}${kpi("Parcelas por mês", brl(parc), renda ? pct(parc / renda) + " da renda" : "", "calendar", renda && parc / renda > .3 ? "bad" : "")}${kpi("Juros médios", jm.toLocaleString("pt-BR", {maximumFractionDigits: 2}) + "% ao mês", jm ? "≈ " + pct(Math.pow(1 + jm / 100, 12) - 1) + " ao ano" : "", "bolt", jm > 3 ? "bad" : "")}${kpi("Livre de dívidas em", plan.meses ? ymLabel(addMonths(curYM(), plan.meses)) : "Já está", plan.meses ? `${plan.meses} meses com o plano` : "", "flag", "good")}</div>
  <div class="cols" style="margin-top:18px"><div>${panel(`${icon("list")} Dívidas`, ds.length ? ds.sort((a, b) => num(b.jurosMes) - num(a.jurosMes)).map(x => `<div class="row"><div class="left">${avatar(x.credor || x.nome)}<div style="min-width:0"><div class="n">${esc(x.nome)}</div><div class="d">${esc(x.tipo || "")} · ${esc(brl(num(x.parcela)))}/mês · ${num(x.restantes)} parcela(s) · ${num(x.jurosMes)}% a.m.</div><div class="d">${whoLine(d, {titular: x.titular, resp: debtResp(x), pagador: x.pagador})}</div></div></div><div class="right"><div class="a">${esc(brl(num(x.saldo)))}</div><button class="btn icon ghost" data-act="div-edit" data-id="${x.id}" aria-label="Editar">${icon("edit")}</button></div></div>`).join("") : empty("Nenhuma dívida cadastrada.", "Ótimo! Se tiver alguma, cadastre para entrar no plano."), `<button class="btn small" data-act="div-new">${icon("plus")} Dívida</button>`)}</div>
  <div>${panel(`${icon("bolt")} Plano para quitar`, ds.length ? `<div class="form2"><label class="f">Valor extra por mês<input class="inp" inputmode="decimal" value="${num(S.divExtra)}" data-chg="div-extra"></label><label class="f">Estratégia<select data-chg="div-method"><option value="avalanche" ${S.divMethod === "avalanche" ? "selected" : ""}>Juros mais altos primeiro</option><option value="snowball" ${S.divMethod === "snowball" ? "selected" : ""}>Menor saldo primeiro</option></select></label></div>
    <dl class="kv"><dt>Quita tudo em</dt><dd>${plan.meses} meses (${esc(ymLabel(addMonths(curYM(), plan.meses)))})</dd><dt>Juros no total</dt><dd>${esc(brl(plan.juros))}</dd><dt>Economia com o extra</dt><dd class="good">${esc(brl(saved))} e ${Math.max(0, base.meses - plan.meses)} meses a menos</dd></dl>
    <div class="sec" style="margin-top:16px">Ordem</div>${plan.ordem.map((o, i) => `<div class="row" style="padding:7px 0"><span>${i + 1}. ${esc(o.nome)}</span><span class="small muted">${esc(ymLabel(addMonths(curYM(), o.mes)))}</span></div>`).join("")}
    ${plan.serie.length > 1 ? lines(labels, [{name: "Saldo devedor", color: "#FB7185", values: plan.serie, area: true}], {h: 200}) : ""}` : empty("Sem dívidas para planejar."))}</div></div>`;
};
function divForm(x) {
  const d = S.d;
  formModal(x ? "Editar dívida" : "Nova dívida", [
    {k: "nome", l: "Nome", ph: "Ex.: Empréstimo Itaú", req: true}, {k: "tipo", l: "Tipo", t: "select", opts: ["Empréstimo", "Financiamento", "Cartão (rotativo)", "Acordo / renegociação", "Pessoa (familiar, amigo)", "Cheque especial", "Outro"].map(t => [t, t])},
    {k: "credor", l: "Com quem", ph: "Banco ou pessoa"}, {k: "titular", l: "Quem fez (em nome de quem)", t: "select", opts: titOpts(d), def: S.me},
    {k: "resp", l: "De quem é a dívida", t: "select", opts: respOpts(d), def: CASAL}, {k: "pagador", l: "Responsável fixo por pagar", t: "select", opts: pagOpts(d), def: ""},
    {k: "saldo", l: "Quanto falta pagar (R$)", t: "number", req: true}, {k: "parcela", l: "Parcela mensal (R$)", t: "number"},
    {k: "restantes", l: "Parcelas restantes", t: "number", step: "1"}, {k: "jurosMes", l: "Juros ao mês (%)", t: "number", help: "Está no contrato como taxa mensal ou CET."},
    {k: "dia", l: "Dia do vencimento", t: "number", step: "1", def: 10}],
  x, v => { const id = x ? x.id : uid(); commit(x ? `Editou a dívida ${v.nome}` : `Cadastrou a dívida ${v.nome}`, d => { if (x) Object.assign(d.dividas.find(z => z.id === id), v); else d.dividas.push({id, ...v}); }); },
  x ? {onDelete: () => commit(`Excluiu a dívida ${x.nome}`, d => { d.dividas = d.dividas.filter(z => z.id !== x.id); })} : {});
}
Object.assign(ACT, {"div-new": () => divForm(null), "div-edit": a => divForm(S.d.dividas.find(x => x.id === a.dataset.id))});
Object.assign(CHG, {"div-extra": el => { S.divExtra = num(parseNum(el.value)); render(); }, "div-method": el => { S.divMethod = el.value; render(); }});

/* ---------- metas e CDB ---------- */
V.metas = d => {
  const c = d.cdb, sim = cdbSim(num(c.saldo), num(c.aporte), num(c.pctCdi), num(c.cdi), Math.max(1, Math.min(120, num(c.meses) || 36))), fim = sim[sim.length - 1];
  const gasto = projection(d, CASAL, 1)[0].gastos, reservaAlvo = gasto * num(d.cfg.reservaMeses), reserva = d.metas.find(m => m.reserva);
  const lbl = sim.map(r => ymLabel(addMonths(curYM(), r.m)));
  return head("Metas e CDB", "Objetivos do casal, reserva de emergência e quanto o dinheiro rende no CDB.") +
  `<div class="grid">${kpi("Guardado nas metas", brl(sum(d.metas, m => num(m.guardado))), `${d.metas.length} meta(s)`, "piggy", "good")}${kpi("Reserva ideal", brl(reservaAlvo), `${num(d.cfg.reservaMeses)} meses dos gastos`, "shield")}${kpi("No CDB hoje", brl(num(c.saldo)), `${num(c.pctCdi)}% do CDI`, "trend_up")}${kpi(`CDB em ${num(c.meses)} meses`, brl(fim.liquido), `Já sem IR. Rendimento ${brl(fim.liquido - fim.aportado)}`, "spark", "good")}</div>` +
  sec("Metas", `<button class="btn small" data-act="meta-new">${icon("plus")} Meta</button>`) +
  (!reserva ? `<div class="note" style="margin-bottom:12px">${icon("shield")} Vocês ainda não têm uma meta de reserva de emergência. O ideal é ${esc(brl0(reservaAlvo))} (${num(d.cfg.reservaMeses)} meses de gastos). <button class="btn small" data-act="meta-reserva" style="margin-left:6px">Criar agora</button></div>` : "") +
  (d.metas.length ? `<div class="grid">${d.metas.map(m => { const p = goalPlan(m), prog = num(m.alvo) ? num(m.guardado) / num(m.alvo) : 0; return `<div class="kpi glass"><div class="top"><div class="ic">${icon(m.reserva ? "shield" : "flag")}</div><span style="flex:1">${esc(m.nome)}</span><button class="btn icon ghost" data-act="meta-edit" data-id="${m.id}" aria-label="Editar">${icon("edit")}</button></div>
    <div class="v">${esc(brl(num(m.guardado)))}</div><div class="s">de ${esc(brl(num(m.alvo)))} · ${pct(prog)}</div><div class="btrack">${bar(prog, "var(--aurora)")}</div>
    <div class="s">${p.falta <= 0 ? `<span class="good">Meta alcançada!</span>` : p.mensal ? `Guardar ${esc(brl(p.mensal))}/mês até ${esc(ymLabel(m.prazo.slice(0, 7)))}` : `Faltam ${esc(brl(p.falta))}`}</div>
    <div class="btns" style="margin-top:10px"><button class="btn small" data-act="meta-add" data-id="${m.id}">${icon("plus")} Guardar</button></div></div>`; }).join("")}</div>` : empty("Nenhuma meta ainda.", "Viagem, casamento, carro, reserva…", `<button class="btn primary" data-act="meta-new">${icon("plus")} Criar meta</button>`)) +
  sec("Simulador de CDB") +
  `<div class="cols"><div>${panel(`${icon("trend_up")} Crescimento`, lines(lbl, [{name: "Valor líquido", color: "#5EEAD4", values: sim.map(r => r.liquido), area: true}, {name: "Quanto vocês colocaram", color: "#A78BFA", values: sim.map(r => r.aportado), dash: true}]))}</div>
  <div>${panel(`${icon("gear")} Parâmetros`, `<div class="form2">${[["saldo", "Já tenho (R$)"], ["aporte", "Vou guardar por mês (R$)"], ["pctCdi", "% do CDI"], ["cdi", "CDI ao ano (%)"], ["meses", "Por quantos meses"]].map(([k, l]) => `<label class="f">${l}<input class="inp" inputmode="decimal" value="${num(c[k])}" data-chg="cdb" data-k="${k}"></label>`).join("")}</div>
    <p class="tiny muted" style="margin:0">IR regressivo: 22,5% até 6 meses, 20% até 1 ano, 17,5% até 2 anos e 15% depois. CDB de banco grande tem garantia do FGC até R$ 250 mil por CPF. Isto é uma simulação, não recomendação de investimento.</p>`)}</div></div>`;
};
function metaForm(m, pre = {}) {
  formModal(m ? "Editar meta" : "Nova meta", [{k: "nome", l: "Nome", ph: "Ex.: Viagem", req: true}, {k: "alvo", l: "Quanto precisa (R$)", t: "number", req: true}, {k: "guardado", l: "Já guardado (R$)", t: "number"}, {k: "prazo", l: "Até quando", t: "month"}, {k: "reserva", l: "É a reserva de emergência", t: "check"}],
    m || pre, v => { const id = m ? m.id : uid(); commit(m ? `Editou a meta ${v.nome}` : `Criou a meta ${v.nome}`, d => { if (m) Object.assign(d.metas.find(x => x.id === id), v); else d.metas.push({id, ...v}); }); },
    m ? {onDelete: () => commit(`Excluiu a meta ${m.nome}`, d => { d.metas = d.metas.filter(x => x.id !== m.id); })} : {});
}
Object.assign(ACT, {
  "meta-new": () => metaForm(null), "meta-edit": a => metaForm(S.d.metas.find(m => m.id === a.dataset.id)),
  "meta-reserva": () => metaForm(null, {nome: "Reserva de emergência", alvo: Math.round(projection(S.d, CASAL, 1)[0].gastos * num(S.d.cfg.reservaMeses)), reserva: true}),
  "meta-add": a => { const m = S.d.metas.find(x => x.id === a.dataset.id); formModal(`Guardar em ${m.nome}`, [{k: "v", l: "Valor (R$)", t: "number", req: true}], null, v => commit(`Guardou ${brl(v.v)} em ${m.nome}`, d => { const z = d.metas.find(x => x.id === m.id); z.guardado = round2(num(z.guardado) + v.v); })); },
});
CHG.cdb = el => { const k = el.dataset.k, v = num(parseNum(el.value)); commit(`Simulação do CDB: ${k} = ${v}`, d => { d.cdb[k] = v; }, {quiet: true}); };
