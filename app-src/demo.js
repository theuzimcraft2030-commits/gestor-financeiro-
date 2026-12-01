/* ============================================================
   Dados de exemplo (fictícios) para testar sem cadastrar nada
   ============================================================ */
function demoData() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], vary = (v, p = .25) => round2(v * (1 - p + rnd() * 2 * p));
  const d = newData("Matheus", "Ana"); d.criado = addMonths(curYM(), -3) + "-01";
  Object.assign(d.users[0], {salario: 4800, extras: 350, diaPag: 5}); Object.assign(d.users[1], {salario: 3900, extras: 0, diaPag: 5});
  d.contas = [{id: "a1", nome: "Nubank Matheus", banco: "Nubank", dono: "u1", saldo: 1240.55, saldoData: todayISO()}, {id: "a2", nome: "Inter Ana", banco: "Inter", dono: "u2", saldo: 865.1, saldoData: todayISO()}, {id: "a3", nome: "Itaú Ana", banco: "Itaú", dono: "u2", saldo: 312.4, saldoData: todayISO()}];
  d.cartoes = [{id: "c1", nome: "Roxinho", banco: "Nubank", dono: "u1", limite: 9000, fecha: 3, vence: 10}, {id: "c2", nome: "Itaú Click", banco: "Itaú", dono: "u2", limite: 6000, fecha: 26, vence: 5}];
  d.fixas = [
    {id: "f1", nome: "Aluguel", valor: 1500, dia: 5, cat: "Moradia", resp: CASAL, busca: "aluguel", titular: "u1", pagador: "u1", ativo: true},
    {id: "f2", nome: "Condomínio", valor: 320, dia: 10, cat: "Moradia", resp: CASAL, busca: "condominio", titular: "u1", pagador: "u2", ativo: true},
    {id: "f3", nome: "Luz Enel", valor: 185, dia: 15, cat: "Contas da casa", resp: CASAL, busca: "enel", titular: "u2", pagador: "u1", ativo: true},
    {id: "f4", nome: "Internet Vivo", valor: 109.9, dia: 20, cat: "Contas da casa", resp: CASAL, busca: "vivo", titular: "u2", pagador: "u2", ativo: true},
    {id: "f5", nome: "Academia", valor: 119.9, dia: 8, cat: "Saúde", resp: "u2", busca: "smart fit", titular: "u2", pagador: "u2", ativo: true},
    {id: "f6", nome: "Celular Claro", valor: 59.9, dia: 12, cat: "Contas da casa", resp: "u1", busca: "claro", titular: "u1", pagador: "u1", ativo: true}];
  d.dividas = [
    {id: "d1", nome: "Empréstimo pessoal", tipo: "Empréstimo", credor: "Banco Pan", titular: "u1", resp: CASAL, pagador: "u1", saldo: 6200, parcela: 480, restantes: 18, jurosMes: 4.2, dia: 15},
    {id: "d2", nome: "Financiamento da moto", tipo: "Financiamento", credor: "Honda", titular: "u1", resp: "u1", pagador: "u1", saldo: 9800, parcela: 520, restantes: 24, jurosMes: 1.6, dia: 22},
    {id: "d3", nome: "Acordo cartão antigo", tipo: "Acordo / renegociação", credor: "Serasa", titular: "u2", resp: "u2", pagador: "u2", saldo: 1150, parcela: 115, restantes: 10, jurosMes: 2.5, dia: 18}];
  d.metas = [{id: "m1", nome: "Reserva de emergência", alvo: 18000, guardado: 3200, reserva: true}, {id: "m2", nome: "Viagem para Gramado", alvo: 4500, guardado: 900, prazo: addMonths(curYM(), 9)}];
  d.cdb = {saldo: 3200, aporte: 400, pctCdi: 105, cdi: 14.15, meses: 36};
  d.orc = {"Supermercado": 1300, "Restaurantes e delivery": 450, "Transporte": 400, "Compras": 350, "Lazer": 300};
  d.acertos = [{id: "ac1", de: "u2", para: "u1", valor: 300, data: addMonths(curYM(), -1) + "-08", nota: "Pix"}];
  const tx = (data, desc, valor, cat, dono, extra = {}) => d.txs.push({id: uid(), data, desc, valor: round2(valor), cat: cat || categorize(desc, valor), dono, ...extra});
  const card = id => d.cartoes.find(c => c.id === id);
  const cardTx = (data, desc, valor, cid, extra = {}) => { const c = card(cid); tx(data, desc, -Math.abs(valor), null, c.dono, {cartao: cid, fatura: faturaDe(c, data), ...extra}); };
  const today = todayISO(), dT = +today.slice(8, 10);
  for (let k = -3; k <= 0; k++) {
    const ym = addMonths(curYM(), k), lim = k === 0 ? dT : daysIn(ym), day = n => `${ym}-${pad(Math.min(n, daysIn(ym)))}`, ok = n => n <= lim;
    if (ok(5)) { tx(day(5), "SALARIO EMPRESA ALFA LTDA", 4800, "Salário e rendas", "u1", {conta: "a1"}); tx(day(5), "PROVENTOS FOLHA CLINICA BEM ESTAR", 3900, "Salário e rendas", "u2", {conta: "a2"}); }
    if (ok(20)) tx(day(20), "PIX RECEBIDO FREELA SITE", 350, "Outras entradas", "u1", {conta: "a1"});
    if (ok(5)) tx(day(5), "PIX ENVIADO IMOBILIARIA CENTRAL ALUGUEL", -1500, "Moradia", "u1", {conta: "a1"});
    if (ok(10)) tx(day(10), "BOLETO CONDOMINIO RES JARDINS", -320, "Moradia", "u2", {conta: "a2"});
    if (ok(15)) tx(day(15), "DEBITO AUTOMATICO ENEL ENERGIA", -vary(185, .12), "Contas da casa", "u1", {conta: "a1"});
    if (ok(20)) tx(day(20), "VIVO FIBRA INTERNET", -109.9, "Contas da casa", "u2", {conta: "a3"});
    if (ok(12)) tx(day(12), "CLARO MOVEL", -59.9, "Contas da casa", "u1", {conta: "a1"});
    if (ok(8)) cardTx(day(8), "SMART FIT MENSALIDADE", 119.9, "c2");
    if (ok(2)) tx(day(2), "TARIFA PACOTE SERVICOS", -32.9, "Tarifas e juros", "u1", {conta: "a1"});
    if (ok(15)) tx(day(15), "PARCELA EMPRESTIMO BANCO PAN", -480, "Empréstimos", "u1", {conta: "a1"});
    if (ok(22)) tx(day(22), "FINANCIAMENTO HONDA MOTO", -520, "Empréstimos", "u1", {conta: "a1"});
    if (ok(18)) tx(day(18), "ACORDO SERASA LIMPA NOME", -115, "Empréstimos", "u2", {conta: "a2"});
    if (k === -2 && ok(11)) tx(day(11), "JUROS ROTATIVO CARTAO", -58.4, "Tarifas e juros", "u2", {conta: "a2"});
    if (ok(9)) tx(day(9), "IOF COMPRA INTERNACIONAL", -vary(6, .5), "Tarifas e juros", "u1", {conta: "a1"});
    // assinaturas
    if (ok(6)) cardTx(day(6), "NETFLIX.COM", 44.9, "c1"); if (ok(14)) cardTx(day(14), "SPOTIFY P FAMILIA", 34.9, "c2"); if (ok(19)) cardTx(day(19), "AMAZON PRIME CANAIS", 19.9, "c1");
    if (ok(23)) cardTx(day(23), "DISNEY PLUS", 43.9, "c2"); if (ok(3)) cardTx(day(3), "GOOGLE ONE STORAGE", 9.99, "c1");
    // dia a dia
    for (let i = 0; i < 6; i++) { const n = 2 + i * 5 + Math.floor(rnd() * 3); if (ok(n)) { const who = rnd() > .5 ? "c1" : "c2"; cardTx(day(n), pick(["ASSAI ATACADISTA", "CARREFOUR HIPER", "SUPERMERCADO DIA A DIA", "HORTIFRUTI BOM PRECO"]), vary(k === 0 ? 260 : 220, .4), who); } }
    for (let i = 0; i < 9; i++) { const n = 1 + Math.floor(rnd() * 28); if (ok(n)) cardTx(day(n), pick(["IFOOD *RESTAURANTE SABOR", "IFOOD *BURGER HOUSE", "RAPPI PIZZARIA NAPOLI", "PADARIA PAO QUENTE", "STARBUCKS SHOPPING"]), vary(k === 0 ? 68 : 52, .5), rnd() > .45 ? "c1" : "c2"); }
    for (let i = 0; i < 8; i++) { const n = 1 + Math.floor(rnd() * 28); if (ok(n)) cardTx(day(n), pick(["UBER *TRIP", "99 TECNOLOGIA"]), vary(24, .5), rnd() > .5 ? "c1" : "c2"); }
    for (let i = 0; i < 2; i++) { const n = 4 + Math.floor(rnd() * 22); if (ok(n)) tx(day(n), "POSTO IPIRANGA", -vary(160, .2), "Transporte", "u1", {conta: "a1"}); }
    for (let i = 0; i < 10; i++) { const n = 1 + Math.floor(rnd() * 28); if (ok(n)) tx(day(n), pick(["PIX ENVIADO CAFE DA ESQUINA", "LANCHONETE DO ZE", "PADARIA BELA VISTA", "SORVETERIA GELATO"]), -vary(16, .5), null, rnd() > .5 ? "u1" : "u2", {conta: rnd() > .5 ? "a1" : "a2"}); }
    if (ok(16)) cardTx(day(16), "DROGARIA RAIA", vary(75, .5), "c2"); if (ok(25)) cardTx(day(25), pick(["SHOPEE BR", "MERCADOLIVRE", "AMAZON BR"]), vary(130, .5), "c1");
    if (ok(17)) cardTx(day(17), pick(["CINEMARK", "SYMPLA INGRESSOS", "STEAM GAMES"]), vary(90, .4), rnd() > .5 ? "c1" : "c2");
    if (ok(24)) cardTx(day(24), pick(["SALAO BELEZA PURA", "BOTICARIO"]), vary(95, .3), "c2"); if (ok(13)) cardTx(day(13), "PETZ RACAO", vary(140, .15), "c1");
    if (k === 0 && ok(Math.min(dT, 3))) cardTx(day(Math.min(dT, 3)), "RENNER LOJA SHOPPING", 159.9, "c2");
  }
  // compras parceladas (parcela no mês de cada fatura)
  const parc = (cid, desc, total, n, startK) => { const c = card(cid), grupo = uid(), each = round2(total / n), data = `${addMonths(curYM(), startK)}-${pad(Math.min(12, daysIn(addMonths(curYM(), startK))))}`, f0 = faturaDe(c, data);
    for (let i = 1; i <= n; i++) { const fat = addMonths(f0, i - 1); if (fat > faturaDe(c, todayISO())) break; tx(data, `${desc} ${pad(i)}/${pad(n)}`, -each, null, c.dono, {cartao: cid, fatura: fat, parc: {n: i, t: n}, grupo}); } };
  parc("c1", "MAGAZINE LUIZA GELADEIRA", 2899, 10, -5); parc("c1", "KABUM NOTEBOOK", 3480, 12, -2); parc("c2", "ZARA BRASIL", 389.7, 3, -1); parc("c2", "DECOLAR PASSAGENS", 1680, 6, -1);
  // pagamentos de fatura do mês anterior
  for (const c of d.cartoes) for (let k = -2; k <= 0; k++) { const ym = addMonths(curYM(), k), due = `${ym}-${pad(num(c.vence))}`; if (due > todayISO()) continue; const tot = -sum(d.txs.filter(t => t.cartao === c.id && t.fatura === ym), t => t.valor); if (tot > 0) tx(due, "PAGAMENTO DE FATURA " + c.banco.toUpperCase(), -tot, "Pagamento de cartão", c.dono, {conta: c.dono === "u1" ? "a1" : "a2"}); }
  d.txs.forEach(t => { if (t.cat === "Supermercado" || t.cat === "Pets") t.resp = CASAL; });
  d.imports = [{id: "i1", tipo: "extrato", nome: "extrato-nubank-3meses.ofx", dono: "u1", conta: "a1", em: todayISO(), qtd: d.txs.filter(t => t.conta === "a1").length, total: 0}];
  d.log = [{t: new Date().toISOString(), u: "u1", txt: "Abriu os dados de exemplo"}];
  return d;
}
