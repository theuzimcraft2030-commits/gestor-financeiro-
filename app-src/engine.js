/* ============================================================
   Motor de análise: meses, faturas, parcelamentos, plano do mês,
   projeção, saúde, alertas, acerto do casal e levantamento de economia
   ============================================================ */
const isSpend = t => t.valor < 0 && !NOT_SPENDING.has(t.cat);
const isIncome = t => t.valor > 0 && !NOT_SPENDING.has(t.cat) && t.cat !== "Transferências" && t.cat !== "Pagamento de cartão";
/* mês de competência: parcelas contam no mês da fatura; o resto na data da compra */
const tm = t => t.parc && t.fatura ? t.fatura : t.data.slice(0, 7);
const respOf = t => t.resp || (SHARED_CATS.has(t.cat) ? CASAL : t.dono);
function shareOf(d, uid) {
  if (uid === CASAL) return 1;
  const c = d.cfg; let p1;
  if (c.divisao === "igual") p1 = .5;
  else if (c.divisao === "custom") p1 = clamp(num(c.pctU1), 0, 100) / 100;
  else { const a = income(d.users[0]), b = income(d.users[1]); p1 = a + b > 0 ? a / (a + b) : .5; }
  return uid === "u1" ? p1 : 1 - p1;
}
/* quanto de um gasto pertence à visão (casal = tudo; pessoa = o que é dela + parte do casal) */
function viewShare(d, view, resp) { if (view === CASAL) return 1; if (resp === view) return 1; if (resp === CASAL) return shareOf(d, view); return 0; }
const ownedBy = (view, dono) => view === CASAL || dono === view;
const viewTxs = (d, view) => view === CASAL ? d.txs : d.txs.filter(t => t.dono === view);
const viewIncome = (d, view) => view === CASAL ? sum(d.users, income) : income(d.users.find(u => u.id === view));

function monthsWithData(d, view) { return [...new Set(viewTxs(d, view).map(tm))].sort(); }
/* últimos meses completos (sem o mês atual), até n */
function refMonths(d, view, n = 3) { const cur = curYM(), ms = monthsWithData(d, view).filter(m => m < cur); return ms.slice(-n); }
function monthly(d, view, n = 6) {
  const out = [], cur = curYM(), txs = viewTxs(d, view);
  for (let k = n - 1; k >= 0; k--) {
    const ym = addMonths(cur, -k), mt = txs.filter(t => tm(t) === ym);
    out.push({ym, entradas: round2(sum(mt.filter(isIncome), t => t.valor)), saidas: round2(-sum(mt.filter(isSpend), t => t.valor))});
  }
  return out;
}
function byCat(d, view, ym, txs) {
  const agg = {};
  for (const t of txs || viewTxs(d, view)) if (isSpend(t) && (!ym || tm(t) === ym)) agg[t.cat] = (agg[t.cat] || 0) - t.valor;
  return Object.entries(agg).map(([cat, v]) => ({cat, v: round2(v)})).sort((a, b) => b.v - a.v);
}
function catAvg(d, view) {
  const ms = refMonths(d, view, 3), n = ms.length || 1, agg = {};
  for (const t of viewTxs(d, view)) if (isSpend(t) && ms.includes(tm(t))) agg[t.cat] = (agg[t.cat] || 0) - t.valor / n;
  return {meses: ms, porCat: agg, total: sum(Object.values(agg))};
}

/* ---------- cartões e faturas ---------- */
function faturaDe(card, dataISO) { // mês (AAAA-MM) da fatura que vence com essa compra
  const day = +dataISO.slice(8, 10), ym = dataISO.slice(0, 7), fecha = num(card.fecha) || 1, vence = num(card.vence) || 10;
  let closeYM = day >= fecha ? addMonths(ym, 1) : ym; // ciclo que fecha nesse mês
  return vence > fecha ? closeYM : addMonths(closeYM, 1);
}
const cardTxs = (d, cid, ym) => d.txs.filter(t => t.cartao === cid && (!ym || t.fatura === ym));
function invoice(d, cid, ym) {
  const itens = cardTxs(d, cid, ym), compras = itens.filter(t => t.cat !== "Pagamento de cartão");
  const total = round2(-sum(compras, t => t.valor)), pagamentos = round2(sum(itens.filter(t => t.cat === "Pagamento de cartão"), t => t.valor));
  const parcelados = compras.filter(t => t.parc), novos = compras.filter(t => !t.parc || t.parc.n === 1);
  const prevKeys = new Set(d.txs.filter(t => t.cartao && tm(t) < ym).map(t => merchantKey(t.desc)));
  const novosLugares = novos.filter(t => t.valor < 0 && !prevKeys.has(merchantKey(t.desc)));
  const prev = round2(-sum(cardTxs(d, cid, addMonths(ym, -1)).filter(t => t.cat !== "Pagamento de cartão"), t => t.valor));
  return {ym, itens, compras, total, pagamentos, parcelados, novos, novosLugares, prev,
    totParc: round2(-sum(parcelados, t => t.valor)), totNovos: round2(-sum(novos, t => t.valor)),
    imp: d.imports.find(i => i.cartao === cid && i.fatura === ym)};
}
const grpKey = t => t.grupo || `${t.cartao}|${merchantKey(t.desc)}|${Math.abs(round2(t.valor))}|${t.parc.t}`;
/* parcelas que ainda vão cair, a partir da última parcela conhecida de cada compra */
function futureInstallments(d, view = CASAL) {
  const last = {};
  for (const t of d.txs) if (t.parc && t.fatura && ownedBy(view, t.dono)) { const k = grpKey(t); if (!last[k] || last[k].parc.n < t.parc.n) last[k] = t; }
  const out = {};
  for (const t of Object.values(last)) for (let k = 1; k <= t.parc.t - t.parc.n; k++) {
    const ym = addMonths(t.fatura, k); (out[ym] = out[ym] || []).push({desc: t.desc.replace(PARC_RX2, "").replace(PARC_RX, "").trim(), valor: -t.valor, n: t.parc.n + k, t: t.parc.t, cartao: t.cartao, dono: t.dono});
  }
  return out;
}
function cardStatus(d, card) {
  const cur = faturaDe(card, todayISO()), inv = invoice(d, card.id, cur), fut = futureInstallments(d, CASAL);
  let futuro = 0; for (const [ym, arr] of Object.entries(fut)) if (ym > cur) futuro += sum(arr.filter(x => x.cartao === card.id), x => x.valor);
  // fatura atual = compras conhecidas + parcelas projetadas que ainda não chegaram
  const projAtual = sum((fut[cur] || []).filter(x => x.cartao === card.id), x => x.valor);
  const aberta = round2(inv.total + projAtual), usado = round2(aberta + futuro), limite = num(card.limite);
  const fecha = num(card.fecha) || 1, melhorDia = fecha >= 28 ? 1 : fecha + 1;
  return {cur, inv, aberta, futuro: round2(futuro), usado, limite, livre: round2(limite - usado), uso: limite ? usado / limite : 0, melhorDia};
}

/* ---------- contas fixas ---------- */
const STOPW = new Set(["conta", "contas", "pagamento", "fatura", "cartao", "enviado", "recebido", "compra", "debito", "credito", "parcela", "mensal", "pagto", "boleto"]);
const toks = s => norm(s).replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w.length >= 4 && !STOPW.has(w));
function matchFixa(d, f, ym) {
  const ft = toks(f.nome + " " + (f.busca || "")), v = num(f.valor);
  return d.txs.find(t => t.valor < 0 && t.data.slice(0, 7) === ym && !t.cartao && Math.abs(-t.valor - v) <= Math.max(2, v * .06) &&
    (ft.some(w => norm(t.desc).includes(w)) || (f.cat && t.cat === f.cat && Math.abs(-t.valor - v) < .01)));
}
const debtResp = v => v.resp || v.dono || CASAL;
function matchDivida(d, v, ym) {
  const ft = toks(v.nome + " " + (v.credor || "") + " " + (v.busca || "")), p = num(v.parcela); if (!p) return null;
  return d.txs.find(t => t.valor < 0 && t.data.slice(0, 7) === ym && !t.cartao && Math.abs(-t.valor - p) <= Math.max(2, p * .06) && (ft.some(w => norm(t.desc).includes(w)) || t.cat === "Empréstimos"));
}
/* lançamento achado no extrato que é uma conta fixa ou parcela de dívida herda o "de quem é" dela */
let _lk = null, _lkSig = "";
function linkMap(d) {
  const sig = d.txs.length + "|" + JSON.stringify(d.fixas) + JSON.stringify(d.dividas);
  if (_lk && _lkSig === sig && _lk.d === d) return _lk.m;
  const m = new Map(), months = [...new Set(d.txs.map(t => t.data.slice(0, 7)))];
  for (const ym of months) {
    for (const f of d.fixas) { const t = matchFixa(d, f, ym); if (t && !m.has(t.id)) m.set(t.id, {resp: f.resp || CASAL, nome: f.nome, kind: "fixa", id: f.id}); }
    for (const v of d.dividas) { const t = matchDivida(d, v, ym); if (t && !m.has(t.id)) m.set(t.id, {resp: debtResp(v), nome: v.nome, kind: "divida", id: v.id}); }
  }
  _lk = {d, m}; _lkSig = sig; return m;
}
const respEff = (d, t) => t.resp || (linkMap(d).get(t.id) || {}).resp || respOf(t);
function bills(d, ym = curYM(), view = CASAL) {
  const dim = daysIn(ym), isCur = ym === curYM(), dToday = +todayISO().slice(8, 10), out = [];
  for (const f of d.fixas) {
    if (f.ativo === false || (f.inicio && f.inicio > ym) || (f.fim && f.fim < ym)) continue;
    const sh = viewShare(d, view, f.resp || CASAL); if (!sh) continue;
    const man = (d.pagos[ym] || {})[f.id], tx = man === undefined ? matchFixa(d, f, ym) : null, pago = man !== undefined ? !!man : !!tx;
    const dia = Math.min(num(f.dia) || 1, dim);
    out.push({id: f.id, kind: "fixa", nome: f.nome, valor: round2(num(f.valor) * sh), total: num(f.valor), dia, cat: f.cat, resp: f.resp || CASAL, titular: f.titular || "", pagador: f.pagador || "", porQuem: man && man.por, pago, auto: !!tx && man === undefined, txId: tx && tx.id, late: !pago && isCur && dia < dToday});
  }
  for (const v of d.dividas) {
    if (num(v.restantes) <= 0 || !num(v.parcela)) continue; const sh = viewShare(d, view, debtResp(v)); if (!sh) continue;
    const key = "div_" + v.id, man = (d.pagos[ym] || {})[key], tx = man === undefined ? matchDivida(d, v, ym) : null, pago = man !== undefined ? !!man : !!tx, dia = Math.min(num(v.dia) || 10, dim);
    out.push({id: key, kind: "divida", nome: v.nome, valor: round2(num(v.parcela) * sh), total: num(v.parcela), dia, cat: "Empréstimos", resp: debtResp(v), titular: v.titular || "", pagador: v.pagador || "", porQuem: man && man.por, pago, auto: !!tx && man === undefined, txId: tx && tx.id, late: !pago && isCur && dia < dToday});
  }
  for (const c of d.cartoes) {
    const sh = viewShare(d, view, c.dono); if (!sh) continue;
    const inv = invoice(d, c.id, ym), proj = sum(((futureInstallments(d, CASAL))[ym] || []).filter(x => x.cartao === c.id), x => x.valor), val = round2(inv.total + proj);
    if (val <= 0) continue;
    const key = "card_" + c.id, man = (d.pagos[ym] || {})[key], paidTx = d.txs.some(t => t.cat === "Pagamento de cartão" && t.valor < 0 && t.data.slice(0, 7) === ym && !t.cartao && Math.abs(-t.valor - val) <= Math.max(5, val * .02));
    const pago = man !== undefined ? !!man : paidTx, dia = Math.min(num(c.vence) || 10, dim);
    out.push({id: key, kind: "fatura", nome: "Fatura " + c.nome, valor: round2(val * sh), total: val, dia, cat: "Cartão", resp: c.dono, titular: c.dono, pagador: c.pagador || c.dono, pago, auto: paidTx && man === undefined, late: !pago && isCur && dia < dToday, estimada: !inv.imp});
  }
  return out.sort((a, b) => a.dia - b.dia);
}

/* ---------- plano do mês: quanto ainda dá para gastar ---------- */
function monthPlan(d, view, ym = curYM()) {
  const renda = viewIncome(d, view), bs = bills(d, ym, view);
  const fixas = sum(bs.filter(b => b.kind === "fixa"), b => b.valor), dividas = sum(bs.filter(b => b.kind === "divida"), b => b.valor), faturas = sum(bs.filter(b => b.kind === "fatura"), b => b.valor);
  const matched = new Set(bs.map(b => b.txId).filter(Boolean));
  // gastos à vista (débito, pix, dinheiro) no mês que não são contas fixas
  const avista = -sum(d.txs.filter(t => !t.cartao && isSpend(t) && t.data.slice(0, 7) === ym && !matched.has(t.id) && t.cat !== "Empréstimos"), t => t.valor * viewShare(d, view, respEff(d, t)));
  const meta = renda * num(d.cfg.poupancaMeta) / 100;
  const compromissos = fixas + dividas + faturas, livre = renda - compromissos - avista - meta;
  const isCur = ym === curYM(), restam = isCur ? daysIn(ym) - +todayISO().slice(8, 10) + 1 : daysIn(ym);
  const aPagar = sum(bs.filter(b => !b.pago), b => b.valor);
  return {ym, renda, fixas: round2(fixas), dividas: round2(dividas), faturas: round2(faturas), avista: round2(avista), meta: round2(meta), compromissos: round2(compromissos), livre: round2(livre), porDia: restam > 0 ? round2(Math.max(0, livre) / restam) : 0, restam, aPagar: round2(aPagar), bills: bs,
    status: livre < 0 ? "falta" : livre < renda * .05 ? "apertado" : "ok"};
}
/* gasto variável típico (sem parcelas e sem contas fixas) para projetar */
function varEstimate(d, view) {
  const ms = refMonths(d, view, 3); if (!ms.length) return 0;
  const fixCats = new Set(["Moradia", "Contas da casa", "Assinaturas", "Empréstimos", "Educação"]);
  return round2(-sum(d.txs.filter(t => ms.includes(tm(t)) && isSpend(t) && !t.parc && !fixCats.has(t.cat)), t => t.valor * viewShare(d, view, respOf(t))) / ms.length);
}
function projection(d, view, n = 12) {
  const cur = curYM(), fut = futureInstallments(d, view), ve = varEstimate(d, view), renda = viewIncome(d, view), rows = [];
  for (let k = 0; k < n; k++) {
    const ym = addMonths(cur, k);
    const fixas = sum(d.fixas.filter(f => f.ativo !== false && (!f.fim || f.fim >= ym) && (!f.inicio || f.inicio <= ym)), f => num(f.valor) * viewShare(d, view, f.resp || CASAL));
    const dividas = sum(d.dividas.filter(v => num(v.restantes) > k), v => num(v.parcela) * viewShare(d, view, debtResp(v)));
    let parcelas = sum(fut[ym] || [], x => x.valor * (view === CASAL ? 1 : 1));
    if (k === 0) parcelas += sum(d.txs.filter(t => t.parc && t.fatura === ym && ownedBy(view, t.dono)), t => -t.valor);
    const gastos = fixas + dividas + parcelas + ve;
    rows.push({ym, renda, fixas: round2(fixas), dividas: round2(dividas), parcelas: round2(parcelas), variavel: ve, gastos: round2(gastos), sobra: round2(renda - gastos)});
  }
  let acc = 0; rows.forEach(r => { acc += r.sobra; r.acumulado = round2(acc); });
  return rows;
}

/* ---------- orçamento ---------- */
function budgetStatus(d, view, ym = curYM()) {
  const spent = Object.fromEntries(byCat(d, view, ym).map(x => [x.cat, x.v])), avg = catAvg(d, view).porCat;
  const isCur = ym === curYM(), pace = isCur ? +todayISO().slice(8, 10) / daysIn(ym) : 1;
  const cats = new Set([...Object.keys(d.orc), ...Object.keys(spent)]);
  return [...cats].filter(c => !NOT_SPENDING.has(c) && c !== "Transferências").map(cat => {
    const lim = num(d.orc[cat]) * (view === CASAL ? 1 : shareOf(d, view)), g = spent[cat] || 0;
    const prev = isCur && pace > .15 ? g / pace : g;
    return {cat, limite: round2(lim), gasto: round2(g), media: round2(avg[cat] || 0), previsto: round2(prev), uso: lim ? g / lim : 0, pace, estouro: lim > 0 && prev > lim * 1.02, sugestao: Math.ceil((avg[cat] || g) * .9 / 10) * 10};
  }).sort((a, b) => (b.limite ? 1 : 0) - (a.limite ? 1 : 0) || b.gasto - a.gasto);
}

/* ---------- dívidas ---------- */
function payoff(divs, extra = 0, method = "avalanche", maxM = 120) {
  let ds = divs.filter(v => num(v.saldo) > 0).map(v => ({id: v.id, nome: v.nome, saldo: num(v.saldo), parc: Math.max(num(v.parcela), 1), j: num(v.jurosMes) / 100}));
  if (!ds.length) return {meses: 0, juros: 0, ordem: [], serie: []};
  let juros = 0, m = 0; const ordem = [], serie = [];
  while (ds.length && m < maxM) {
    m++; let livre = extra;
    ds.forEach(x => { const ji = x.saldo * x.j; juros += ji; x.saldo += ji; });
    ds.sort((a, b) => method === "avalanche" ? b.j - a.j || a.saldo - b.saldo : a.saldo - b.saldo);
    ds.forEach(x => { const p = Math.min(x.parc, x.saldo); x.saldo -= p; livre += x.parc - p; });
    for (const x of ds) { if (livre <= 0) break; const p = Math.min(livre, x.saldo); x.saldo -= p; livre -= p; }
    ds.filter(x => x.saldo <= .01).forEach(x => ordem.push({nome: x.nome, mes: m}));
    ds = ds.filter(x => x.saldo > .01); serie.push(round2(sum(ds, x => x.saldo)));
  }
  return {meses: m, juros: round2(juros), ordem, serie, quitada: !ds.length};
}

/* ---------- acerto do casal ---------- */
function settlement(d) {
  const bal = {u1: 0, u2: 0}, porMes = {}, pagos = {u1: 0, u2: 0}, casalTot = {};
  const s1 = shareOf(d, "u1"), s2 = 1 - s1;
  const add = (ym, payer, resp, v, nome) => {
    if (!(payer in bal)) return; const other = payer === "u1" ? "u2" : "u1";
    let deve = 0; if (resp === CASAL) deve = v * (other === "u1" ? s1 : s2); else if (resp === other) deve = v;
    if (resp === CASAL) casalTot[ym] = (casalTot[ym] || 0) + v;
    pagos[payer] += resp === CASAL ? v : 0;
    if (!deve) return; bal[other] -= deve; bal[payer] += deve;
    (porMes[ym] = porMes[ym] || []).push({nome, payer, resp, v, deve: round2(deve), other});
  };
  const lk = linkMap(d);
  for (const t of d.txs) if (isSpend(t) && (t.cat !== "Empréstimos" || lk.has(t.id) || t.resp)) add(tm(t), t.dono, respEff(d, t), -t.valor, lk.has(t.id) ? lk.get(t.id).nome : t.desc);
  for (const [ym, marks] of Object.entries(d.pagos)) { // contas marcadas à mão como pagas por alguém
    for (const f of d.fixas) { const m = marks[f.id]; if (m && typeof m === "object" && m.por && !matchFixa(d, f, ym)) add(ym, m.por, f.resp || CASAL, num(f.valor), f.nome); }
    for (const v of d.dividas) { const m = marks["div_" + v.id]; if (m && typeof m === "object" && m.por && !matchDivida(d, v, ym)) add(ym, m.por, debtResp(v), num(v.parcela), v.nome); }
  }
  for (const a of d.acertos) { bal[a.de] += num(a.valor); bal[a.para] -= num(a.valor); }
  const devedor = bal.u1 < -0.5 ? "u1" : bal.u2 < -0.5 ? "u2" : null;
  return {bal: {u1: round2(bal.u1), u2: round2(bal.u2)}, devedor, credor: devedor ? (devedor === "u1" ? "u2" : "u1") : null, valor: devedor ? round2(-bal[devedor]) : 0, porMes, casalTot, s1, s2};
}

/* ---------- gastos de cada um (pelo "de quem é", não por quem pagou) ---------- */
function personSpend(d, ym) {
  const out = {}, lk = linkMap(d);
  for (const u of d.users) out[u.id] = {total: 0, proprio: 0, casal: 0, pagou: 0, cats: {}, lugares: {}, fontes: {}, n: 0};
  for (const t of d.txs) {
    if (!isSpend(t) || tm(t) !== ym) continue; const r = respEff(d, t), v = -t.valor;
    if (out[t.dono]) { out[t.dono].pagou += v; const src = t.cartao ? (d.cartoes.find(c => c.id === t.cartao) || {}).nome || "Cartão" : t.conta ? (d.contas.find(c => c.id === t.conta) || {}).nome || "Conta" : "À vista"; out[t.dono].fontes[src] = (out[t.dono].fontes[src] || 0) + v; }
    for (const u of d.users) {
      const sh = viewShare(d, u.id, r); if (!sh) continue; const o = out[u.id], part = v * sh;
      o.total += part; if (r === CASAL) o.casal += part; else { o.proprio += part; o.n++; const k = lk.has(t.id) ? lk.get(t.id).nome : prettyName(t.desc); o.lugares[k] = (o.lugares[k] || 0) + part; }
      o.cats[t.cat] = (o.cats[t.cat] || 0) + part;
    }
  }
  for (const o of Object.values(out)) for (const k of ["total", "proprio", "casal", "pagou"]) o[k] = round2(o[k]);
  return out;
}
function personAvg(d, n = 3) {
  const cur = curYM(), ms = [...new Set(d.txs.map(tm))].filter(m => m < cur).sort().slice(-n), acc = {};
  for (const u of d.users) acc[u.id] = {total: 0, cats: {}};
  for (const ym of ms) { const p = personSpend(d, ym); for (const u of d.users) { acc[u.id].total += p[u.id].total / ms.length; for (const [c, v] of Object.entries(p[u.id].cats)) acc[u.id].cats[c] = (acc[u.id].cats[c] || 0) + v / ms.length; } }
  return {meses: ms, porPessoa: acc};
}

/* ---------- recorrências (assinaturas e contas que se repetem) ---------- */
function recurring(d, view = CASAL) {
  const g = {};
  for (const t of viewTxs(d, view)) {
    if (!isSpend(t) || t.parc) continue; const k = merchantKey(t.desc); if (!k) continue;
    (g[k] = g[k] || {k, desc: t.desc, cat: t.cat, meses: new Set(), vals: [], dias: [], donos: new Set(), ult: ""}).meses.add(t.data.slice(0, 7));
    g[k].vals.push(-t.valor); g[k].dias.push(+t.data.slice(8, 10)); g[k].donos.add(t.dono); if (t.data > g[k].ult) g[k].ult = t.data;
  }
  return Object.values(g).filter(x => x.meses.size >= 2 && x.vals.length <= x.meses.size * 1.5 && Math.max(...x.vals) <= Math.min(...x.vals) * 1.25).map(x => {
    const valor = round2(sum(x.vals) / x.vals.length), dia = x.dias.sort((a, b) => a - b)[x.dias.length >> 1];
    const existe = d.fixas.some(f => toks(f.nome + " " + (f.busca || "")).some(w => x.k.includes(w)) || Math.abs(num(f.valor) - valor) < .01) || d.dividas.some(v => Math.abs(num(v.parcela) - valor) <= Math.max(2, valor * .06));
    return {k: x.k, nome: prettyName(x.desc), cat: x.cat, valor, dia, meses: x.meses.size, dono: x.donos.size === 1 ? [...x.donos][0] : CASAL, existe, ult: x.ult, primeiro: [...x.meses].sort()[0]};
  }).sort((a, b) => b.valor - a.valor);
}

/* ---------- saúde financeira ---------- */
function health(d, view) {
  const renda = viewIncome(d, view); if (!renda) return {score: 0, label: "Sem renda", partes: []};
  const p = monthPlan(d, view), proj = projection(d, view, 3), reserva = sum(d.metas.filter(m => m.reserva), m => num(m.guardado)) + num(d.cdb.saldo) * (view === CASAL ? 1 : shareOf(d, view));
  const gastoMes = proj[0].gastos || 1, mesesReserva = reserva / gastoMes;
  const comp = (p.dividas + sum(proj.slice(0, 1), r => r.parcelas)) / renda;
  const atrasos = p.bills.filter(b => b.late).length, sobra = proj[0].sobra / renda;
  const orc = budgetStatus(d, view).filter(b => b.limite > 0), dentro = orc.length ? orc.filter(b => !b.estouro).length / orc.length : .7;
  const partes = [
    ["Sobra no fim do mês", clamp(sobra / .2, 0, 1) * 30, 30, sobra >= .2 ? "Sobram 20% ou mais" : sobra > 0 ? `Sobram ${pct(sobra)} da renda` : "Gastos maiores que a renda"],
    ["Dívidas e parcelas", clamp(1 - comp / .35, 0, 1) * 25, 25, `${pct(comp)} da renda em parcelas`],
    ["Reserva de emergência", clamp(mesesReserva / num(d.cfg.reservaMeses || 6), 0, 1) * 20, 20, `${mesesReserva.toLocaleString("pt-BR", {maximumFractionDigits: 1})} meses guardados`],
    ["Contas em dia", atrasos ? Math.max(0, 15 - atrasos * 5) : 15, 15, atrasos ? `${atrasos} conta(s) atrasada(s)` : "Nenhuma atrasada"],
    ["Orçamento", dentro * 10, 10, orc.length ? `${orc.filter(b => !b.estouro).length} de ${orc.length} categorias no limite` : "Defina limites no orçamento"],
  ];
  const score = Math.round(sum(partes, x => x[1]));
  return {score, label: score >= 80 ? "Excelente" : score >= 60 ? "Boa" : score >= 40 ? "Atenção" : "Crítica", partes, mesesReserva, comp};
}

/* ---------- alertas ---------- */
function alerts(d, view) {
  const out = [], p = monthPlan(d, view), cur = curYM();
  p.bills.filter(b => b.late).forEach(b => out.push(["bad", "alert", `${b.nome} venceu dia ${b.dia}`, `${brl(b.valor)} ainda sem pagamento registrado.`, "fixas"]));
  const dT = +todayISO().slice(8, 10);
  p.bills.filter(b => !b.pago && !b.late && b.dia - dT <= 3 && b.dia >= dT).forEach(b => out.push(["warn", "clock", `${b.nome} vence ${b.dia === dT ? "hoje" : "dia " + b.dia}`, brl(b.valor), "fixas"]));
  if (p.livre < 0) out.push(["bad", "alert", "O mês não fecha", `Faltam ${brl(-p.livre)} entre renda e compromissos.`, "inicio"]);
  for (const u of d.users) {
    if (!ownedBy(view, u.id)) continue; const sc = salaryCheck(d, u.id); if (!sc) continue;
    if (sc.off) out.push(["warn", "alert", `Salário de ${u.nome} veio ${sc.diff < 0 ? "menor" : "maior"} este mês`, `${brl(sc.got)} contra a base de ${brl(sc.base)} (${sc.diff > 0 ? "+" : ""}${brl(sc.diff)}).`, "casal"]);
    else if (!sc.got && num(u.diaPag) && dT > num(u.diaPag) + 3) out.push(["info", "clock", `Salário de ${u.nome} ainda não apareceu este mês`, `A base é ${brl(sc.base)} e costuma cair dia ${num(u.diaPag)}. Importe o extrato para conferir.`, "importar"]);
  }
  for (const c of d.cartoes) { if (!ownedBy(view, c.dono)) continue; const s = cardStatus(d, c); if (s.limite && s.uso > .85) out.push(["warn", "card", `${c.nome} com ${pct(s.uso)} do limite usado`, `Livre: ${brl(s.livre)}.`, "cartoes"]); }
  budgetStatus(d, view).filter(b => b.estouro).slice(0, 3).forEach(b => out.push(["warn", "target", `${b.cat} vai passar do limite`, `No ritmo atual: ${brl(b.previsto)} de ${brl(b.limite)}.`, "orcamento"]));
  const proj = projection(d, view, 6), neg = proj.find(r => r.sobra < 0);
  if (neg) out.push(["warn", "calendar", `${ymLabel(neg.ym)} deve fechar no vermelho`, `Previsão: ${brl(neg.sobra)}.`, "projecao"]);
  const fees = -sum(viewTxs(d, view).filter(t => t.cat === "Tarifas e juros" && tm(t) >= addMonths(cur, -1)), t => t.valor);
  if (fees > 0) out.push(["warn", "cut", `${brl(fees)} em tarifas e juros no último mês`, "Dá para zerar a maioria. Veja o levantamento de economia.", "economia"]);
  const st = settlement(d); if (view === CASAL && st.devedor && st.valor > 20) out.push(["info", "scale", `${userName(d, st.devedor)} deve ${brl(st.valor)} para ${userName(d, st.credor)}`, "Pelo que cada um pagou das despesas do casal.", "casal"]);
  const novas = recurring(d, view).filter(r => !r.existe && r.primeiro >= addMonths(cur, -2));
  if (novas.length) out.push(["info", "repeat", `${novas.length} cobrança(s) nova(s) se repetindo`, novas.slice(0, 3).map(r => r.nome).join(", "), "fixas"]);
  if (!out.length) out.push(["good", "check", "Tudo em ordem", "Nenhuma conta atrasada e o mês fecha positivo.", "inicio"]);
  return out;
}

/* ---------- levantamento de economia ---------- */
function economy(d, view) {
  const renda = viewIncome(d, view), ms = refMonths(d, view, 3), n = ms.length || 1, txs = viewTxs(d, view).filter(t => ms.includes(tm(t)));
  const ops = [], avg = catAvg(d, view).porCat, total = sum(Object.values(avg));
  const add = (id, icon, titulo, detalhe, mensal, nivel, itens) => { if (mensal > 1) ops.push({id, icon, titulo, detalhe, mensal: round2(mensal), anual: round2(mensal * 12), nivel, itens}); };
  // 1. tarifas, juros e multas
  const fees = txs.filter(t => t.cat === "Tarifas e juros" && t.valor < 0), feesM = -sum(fees, t => t.valor) / n;
  const grp = {}; fees.forEach(t => { const k = prettyName(t.desc); grp[k] = (grp[k] || 0) - t.valor / n; });
  add("tarifas", "cut", "Zerar tarifas, juros e multas", "Troque para conta digital sem tarifa, peça isenção de anuidade e pague a fatura inteira para não cair no rotativo.", feesM, "fácil", Object.entries(grp).sort((a, b) => b[1] - a[1]).slice(0, 5));
  // 2. assinaturas
  const subs = recurring(d, view).filter(r => r.cat === "Assinaturas" || /assin|premium|plus|prime|stream/.test(norm(r.nome)));
  if (subs.length) add("assinaturas", "repeat", `Revisar ${subs.length} assinatura(s)`, "Cancele as que vocês não usaram no último mês ou dividam um plano família. Estimativa: cortar um terço.", sum(subs, s => s.valor) / 3, "fácil", subs.map(s => [s.nome, s.valor]));
  // 3. delivery e restaurantes
  const deliv = avg["Restaurantes e delivery"] || 0, merc = avg["Supermercado"] || 0;
  if (deliv > renda * .06 || (merc && deliv > merc * .6)) add("delivery", "spark", "Menos delivery, mais mercado", `Vocês gastam ${brl(deliv)} por mês com restaurantes e delivery${merc ? ` (${pct(deliv / merc)} do mercado)` : ""}. Cortar 30% já faz diferença.`, deliv * .3, "médio");
  // 4. pequenas compras
  const small = txs.filter(t => isSpend(t) && -t.valor < 35 && !t.parc && ["Restaurantes e delivery", "Compras", "Outros", "Lazer", "Transporte"].includes(t.cat));
  if (small.length / n >= 12) add("pequenas", "wallet", "Efeito cafezinho", `${Math.round(small.length / n)} compras pequenas por mês somam ${brl(-sum(small, t => t.valor) / n)}. Combine um valor semanal para isso.`, -sum(small, t => t.valor) / n * .35, "médio");
  // 5. categorias acima do normal no mês atual
  const cur = curYM(), pace = +todayISO().slice(8, 10) / daysIn(cur), now = Object.fromEntries(byCat(d, view, cur).map(x => [x.cat, x.v]));
  for (const [c, v] of Object.entries(now)) { const a = avg[c] || 0, prev = pace > .25 ? v / pace : v; if (pace >= .25 && a > 50 && prev > a * 1.3 && VAR_CATS.has(c)) add("alta_" + c, "trend_up", `${c} acima do normal`, `No ritmo deste mês vai a ${brl(prev)}, contra média de ${brl(a)}. Segurar no normal economiza a diferença.`, prev - a, "fácil"); }
  // 6. transporte por app
  const apps = -sum(txs.filter(t => /uber|99/.test(norm(t.desc)) && t.valor < 0), t => t.valor) / n;
  if (apps > 250) add("apps", "flag", "Corridas de aplicativo", `${brl(apps)} por mês em Uber e 99. Planejar trajetos ou usar transporte público em parte deles economiza uns 25%.`, apps * .25, "médio");
  // 7. dívidas: ordem certa
  const ds = d.dividas.filter(v => view === CASAL || viewShare(d, view, debtResp(v)) > 0);
  if (ds.length >= 2) { const a = payoff(ds, 0, "avalanche"), b = payoff(ds, 0, "snowball"), w = Math.max(0, b.juros - a.juros); if (w > 20) add("dividas", "trend_down", "Quitar dívidas na ordem certa", `Usar o que sobrar primeiro na dívida de juros mais altos economiza ${brl(w)} em juros no total.`, w / Math.max(a.meses, 1), "fácil"); }
  const caras = ds.filter(v => num(v.jurosMes) >= 4);
  if (caras.length) add("portabilidade", "bank", "Trocar dívida cara por uma mais barata", `${caras.map(v => v.nome).join(", ")} com juros de ${caras.map(v => num(v.jurosMes) + "%").join(", ")} ao mês. Portabilidade ou consignado costumam ficar abaixo de 2%.`, sum(caras, v => num(v.saldo) * (num(v.jurosMes) - 2) / 100), "médio");
  // 8. contas da casa
  const casa = avg["Contas da casa"] || 0;
  if (casa > renda * .08) add("casa", "home", "Renegociar internet, celular e energia", `${brl(casa)} por mês em contas da casa. Planos combinados e bandeira tarifária costumam render 10 a 15%.`, casa * .12, "médio");
  // 9. compras parceladas
  const fut = futureInstallments(d, view), next = sum(fut[addMonths(cur, 1)] || [], x => x.valor);
  if (renda && next > renda * .25) add("parcelas", "layers", "Pausar novas compras parceladas", `${brl(next)} do próximo mês já estão comprometidos com parcelas (${pct(next / renda)} da renda). Evitar novas parcelas por 3 meses libera esse dinheiro aos poucos.`, next * .15, "médio");
  // 10. regra 50/30/20
  const needs = sum(Object.entries(avg).filter(([c]) => NEEDS.has(c)), x => x[1]), wants = total - needs;
  if (renda && wants > renda * .3) add("desejos", "heart", "Equilibrar gastos com desejos", `Desejos (lazer, compras, delivery) estão em ${pct(wants / renda)} da renda. O recomendado é até 30%.`, wants - renda * .3, "difícil");
  ops.sort((a, b) => b.mensal - a.mensal);
  const aceitas = d.economia || {}, potencial = sum(ops, o => o.mensal), escolhido = sum(ops.filter(o => aceitas[o.id]), o => o.mensal);
  const fim12 = cdbSim(0, escolhido, num(d.cdb.pctCdi), num(d.cdb.cdi), 12).slice(-1)[0];
  return {ops, potencial: round2(potencial), escolhido: round2(escolhido), meses: ms, needs: round2(needs), wants: round2(wants), total: round2(total), renda, rende12: fim12 ? fim12.liquido : 0};
}

/* ---------- CDB ---------- */
const irAliq = dias => dias <= 180 ? .225 : dias <= 360 ? .20 : dias <= 720 ? .175 : .15;
function cdbSim(ini, aporte, pctCdi, cdi, meses) {
  const tm_ = Math.pow(1 + (cdi / 100) * (pctCdi / 100), 1 / 12) - 1; let saldo = ini, aportado = ini; const rows = [];
  for (let m = 1; m <= meses; m++) { saldo = saldo * (1 + tm_) + aporte; aportado += aporte; const rend = saldo - aportado; rows.push({m, aportado: round2(aportado), bruto: round2(saldo), liquido: round2(saldo - rend * irAliq(m * 30))}); }
  return rows;
}
function goalPlan(m) { const falta = Math.max(0, num(m.alvo) - num(m.guardado)); if (!m.prazo) return {falta, mensal: 0, meses: 0}; const meses = Math.max(1, monthsBetween(curYM(), m.prazo.slice(0, 7))); return {falta, meses, mensal: round2(falta / meses)}; }

/* ---------- salário: achar no extrato e guardar como base ---------- */
const SAL_RX = /salario|proventos|folha|remuneracao|pro ?labore|vencimentos|adiant\w* salar|credito salar/;
const NOT_SAL_RX = /estorno|resgate|rendiment|reembolso|devolucao|cashback|pagamento recebido|emprestimo|juros|aplicacao|cdb/;
const salKeyOf = t => merchantKey(t.desc) || norm(t.desc).slice(0, 24);
function salaryGroups(d, uid) {
  const others = d.users.filter(u => u.id !== uid).map(u => norm(u.nome || "").split(" ")[0]).filter(w => w.length > 2), g = {};
  for (const t of d.txs) {
    if (!(t.valor > 0) || t.dono !== uid || t.cartao || NOT_SPENDING.has(t.cat)) continue;
    const n = norm(t.desc); if (NOT_SAL_RX.test(n)) continue;
    const mk = salKeyOf(t), x = g[mk] || (g[mk] = {mk, txs: [], months: {}, kw: false, cat: false, partner: false}), ym = t.data.slice(0, 7);
    x.txs.push(t); x.months[ym] = round2((x.months[ym] || 0) + t.valor);
    if (SAL_RX.test(n)) x.kw = true; if (t.cat === "Salário e rendas") x.cat = true; if (others.some(w => new RegExp(`\\b${w}\\b`).test(n))) x.partner = true;
  }
  return Object.values(g).map(x => {
    const vals = Object.values(x.months), avg = sum(vals, v => v) / vals.length, last = x.txs.reduce((a, t) => t.data > a.data ? t : a), lastYm = last.data.slice(0, 7);
    const steady = vals.length >= 2 && Math.max(...vals) <= Math.min(...vals) * 1.2;
    const score = (x.kw ? 4 : 0) + (x.cat ? 2 : 0) + (vals.length >= 2 ? 2 : 0) + (steady ? 1 : 0) + (avg >= 800 ? 1 : 0) - (x.partner ? 6 : 0);
    return {...x, avg: round2(avg), last, lastYm, valor: x.months[lastYm], dia: +last.data.slice(8, 10), n: vals.length, score};
  });
}
/* devolve o grupo de créditos que parece ser o salário (ou o já confirmado) */
function findSalary(d, uid) {
  const u = d.users.find(x => x.id === uid); if (!u) return null;
  const gs = salaryGroups(d, uid);
  if (u.salKey) { const k = gs.find(x => x.mk === u.salKey); if (k) return {...k, known: true}; }
  const no = new Set(u.salNo || []);
  const c = gs.filter(x => !no.has(x.mk) && x.score >= 4 && x.avg >= 300).sort((a, b) => b.score - a.score || b.avg - a.avg)[0];
  return c ? {...c, known: false} : null;
}
/* controle do mês: quanto caiu de salário x base guardada */
function salaryCheck(d, uid, ym = curYM()) {
  const u = d.users.find(x => x.id === uid); if (!u || !u.salKey) return null;
  const months = {};
  d.txs.forEach(t => { if (t.valor > 0 && t.dono === uid && !t.cartao && salKeyOf(t) === u.salKey) { const m = t.data.slice(0, 7); months[m] = round2((months[m] || 0) + t.valor); } });
  const base = num(u.salario), got = months[ym] || 0;
  return {base, got, diff: got ? round2(got - base) : 0, off: !!(got && base && Math.abs(got - base) > base * .03), hist: Object.keys(months).sort().slice(-6).map(m => [m, months[m]])};
}
