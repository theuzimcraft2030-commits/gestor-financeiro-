/* ============================================================
   Telas: início, próximos meses, lançamentos, lançamento rápido
   ============================================================ */
V.inicio = d => {
  const v = S.view, p = monthPlan(d, v), h = health(d, v), al = alerts(d, v), mon = monthly(d, v, 6), cats = byCat(d, v, curYM());
  const contas = sum(d.contas.filter(c => ownedBy(v, c.dono)), c => num(c.saldo)), divs = sum(d.dividas, x => num(x.saldo) * viewShare(d, v, debtResp(x)));
  const cards = d.cartoes.filter(c => ownedBy(v, c.dono)).map(c => cardStatus(d, c)), livreCard = sum(cards, c => c.livre), lim = sum(cards, c => c.limite);
  const guard = sum(d.metas, m => num(m.guardado)) + num(d.cdb.saldo);
  const noData = !d.txs.length && !d.fixas.length && !viewIncome(d, v);
  const status = {ok: ["ok", "check", "O mês fecha no azul"], apertado: ["apertado", "alert", "Mês apertado"], falta: ["falta", "alert", "O mês não fecha"]}[p.status];
  const next = p.bills.filter(b => !b.pago).slice(0, 6);
  return head(`Olá, ${esc(userName(d, S.me))}`, `${esc(ymLong(curYM()))} · ${v === CASAL ? "visão do casal" : "visão de " + esc(userName(d, v))}`, viewSwitch(d)) +
  (noData ? `<div class="note" style="margin-bottom:16px">${icon("info")} Comece em três passos: informe a renda em <a data-go="casal" class="grad" style="cursor:pointer;font-weight:700">Acerto do casal</a>, cadastre as <a data-go="fixas" class="grad" style="cursor:pointer;font-weight:700">contas do mês</a> e <a data-go="importar" class="grad" style="cursor:pointer;font-weight:700">importe os extratos</a>.</div>` : "") +
  `<div class="hero glass"><div class="hero-grid"><div>
    <span class="status ${status[0]}">${icon(status[1])} ${status[2]}</span>
    <div class="lbl" style="margin-top:12px">Livre para gastar até o fim do mês</div>
    <div class="val ${p.livre < 0 ? "bad" : ""}">${esc(brl(p.livre))}</div>
    <div class="expl">${p.livre > 0 ? `Dá uns <b>${esc(brl(p.porDia))} por dia</b> nos próximos ${p.restam} dias, já separando ${esc(brl(p.meta))} para guardar.` : `Renda menos contas, faturas, parcelas e o que já foi gasto. Veja onde economizar.`}</div>
    <div class="pills"><div class="pill">Renda<b>${esc(brl0(p.renda))}</b></div><div class="pill">Contas e parcelas<b>${esc(brl0(p.fixas + p.dividas))}</b></div><div class="pill">Faturas do mês<b>${esc(brl0(p.faturas))}</b></div><div class="pill">Gasto à vista<b>${esc(brl0(p.avista))}</b></div></div>
  </div><div class="score">${ring(h.score, h.label)}<div class="small muted" style="max-width:150px">Saúde financeira</div></div></div></div>
  <div class="grid" style="margin-top:16px">
    ${kpi("Saldo nas contas", brl(contas), `${d.contas.filter(c => ownedBy(v, c.dono)).length} conta(s)`, "bank")}
    ${kpi("Limite livre nos cartões", brl(livreCard), lim ? `${pct(1 - livreCard / lim)} usado de ${brl0(lim)}` : "Cadastre seus cartões", "card", livreCard < 0 ? "bad" : "")}
    ${kpi("Total em dívidas", brl(divs), divs ? `${d.dividas.length} dívida(s)` : "Nenhuma dívida", "trend_down", divs ? "warn" : "good")}
    ${kpi("Guardado", brl(guard), `Reserva para ${h.mesesReserva ? h.mesesReserva.toLocaleString("pt-BR", {maximumFractionDigits: 1}) : 0} mês(es)`, "piggy", "good")}
  </div>
  <div class="cols" style="margin-top:18px"><div>
    ${panel(`${icon("bell")} Avisos`, al.slice(0, 7).map(([t, ic, n, s, pg]) => `<div class="alert ${t}"><div class="ai">${icon(ic)}</div><div style="flex:1;min-width:0"><div class="n">${esc(n)}</div><div class="d">${esc(s)}</div></div>${pg && pg !== "inicio" ? `<button class="btn small ghost" data-go="${pg}">Ver</button>` : ""}</div>`).join(""))}
    ${panel(`${icon("chart")} Entradas e saídas`, groupedBars(mon.map(m => ymLabel(m.ym)), [{name: "Entradas", color: "#5EEAD4", values: mon.map(m => m.entradas)}, {name: "Saídas", color: "#A78BFA", values: mon.map(m => m.saidas)}]))}
  </div><div>
    ${panel(`${icon("calendar")} Próximas contas`, next.length ? next.map(b => `<div class="row"><div class="left">${tick(b.pago, "pay", b.id)}<div style="min-width:0"><div class="n">${esc(b.nome)}</div><div class="d">Dia ${b.dia}${b.late ? ` · <span class="bad">atrasada</span>` : ""}${b.estimada ? " · estimada" : ""}</div></div></div><div class="a">${esc(brl(b.valor))}</div></div>`).join("") : empty("Tudo pago este mês.", ""), `<button class="btn small ghost" data-go="fixas">Ver todas</button>`)}
    ${panel(`${icon("layers")} Gastos de ${esc(MESES[+curYM().slice(5) - 1])}`, cats.length ? donut(cats.map(c => [c.cat, c.v]), "Gasto no mês", brl0(sum(cats, c => c.v)), n => CAT_COLOR[n]) : empty("Sem gastos neste mês ainda."))}
  </div></div>`;
};

V.projecao = d => {
  const v = S.view, rows = projection(d, v, 12), labels = rows.map(r => ymLabel(r.ym)), neg = rows.filter(r => r.sobra < 0);
  const fut = futureInstallments(d, v), totParc = sum(Object.values(fut).flat(), x => x.valor);
  return head("Próximos meses", "Renda prevista contra contas fixas, parcelas de dívidas, compras parceladas e o gasto do dia a dia.", viewSwitch(d)) +
  `<div class="grid">${kpi("Sobra média por mês", brl(sum(rows, r => r.sobra) / rows.length), "Nos próximos 12 meses", "trend_up", rows[0].sobra < 0 ? "bad" : "good")}
    ${kpi("Acumulado em 12 meses", brl(rows[11].acumulado), "Se nada mudar", "piggy", rows[11].acumulado < 0 ? "bad" : "")}
    ${kpi("Parcelas a vencer", brl(totParc), `${Object.values(fut).flat().length} parcela(s) em cartões`, "layers")}
    ${kpi("Meses no vermelho", String(neg.length), neg.length ? neg.map(r => ymLabel(r.ym)).slice(0, 4).join(", ") : "Nenhum", "alert", neg.length ? "bad" : "good")}</div>` +
  panel(`${icon("calendar")} Para onde vai a renda`, stackedBars(labels, [{name: "Contas fixas", color: "#7DD3FC", values: rows.map(r => r.fixas)}, {name: "Dívidas", color: "#FB7185", values: rows.map(r => r.dividas)}, {name: "Compras parceladas", color: "#A78BFA", values: rows.map(r => r.parcelas)}, {name: "Dia a dia (média)", color: "#FDBA74", values: rows.map(r => r.variavel)}], {name: "Renda", color: "#5EEAD4", values: rows.map(r => r.renda)})) +
  panel(`${icon("trend_up")} Quanto vocês acumulam`, lines(labels, [{name: "Sobra acumulada", color: "#5EEAD4", values: rows.map(r => r.acumulado), area: true}])) +
  panel("Mês a mês", `<div class="scroll"><table class="resp"><thead><tr><th>Mês</th><th class="num">Renda</th><th class="num">Fixas</th><th class="num">Dívidas</th><th class="num">Parcelas</th><th class="num">Dia a dia</th><th class="num">Sobra</th></tr></thead><tbody>${rows.map(r => `<tr><td class="c-main"><b>${esc(ymLabel(r.ym))}</b></td><td class="num c-sub"><span class="hide-d">Renda ${esc(brl0(r.renda))} · fixas ${esc(brl0(r.fixas))} · dívidas ${esc(brl0(r.dividas))} · parcelas ${esc(brl0(r.parcelas))} · dia a dia ${esc(brl0(r.variavel))}</span><span class="hide-m">${esc(brl0(r.renda))}</span></td><td class="num hide-m">${esc(brl0(r.fixas))}</td><td class="num hide-m">${esc(brl0(r.dividas))}</td><td class="num hide-m">${esc(brl0(r.parcelas))}</td><td class="num hide-m">${esc(brl0(r.variavel))}</td><td class="num c-val ${r.sobra < 0 ? "bad" : "good"}">${esc(brl(r.sobra))}</td></tr>`).join("")}</tbody></table></div>`);
};

/* ---------- lançamentos ---------- */
function txFiltered(d) {
  const f = S.flt, ym = S.ym || curYM(), q = norm(f.q || "");
  return viewTxs(d, S.view).filter(t => (f.all ? true : tm(t) === ym) && (!f.cat || t.cat === f.cat) && (!f.src || (f.src === "avista" ? !t.cartao : t.cartao === f.src || t.conta === f.src))
    && (!f.tipo || (f.tipo === "parc" ? t.parc : f.tipo === "in" ? t.valor > 0 : f.tipo === "casal" ? respOf(t) === CASAL : t.valor < 0)) && (!q || norm(t.desc + " " + t.cat + " " + (t.nota || "")).includes(q)))
    .sort((a, b) => b.data.localeCompare(a.data) || a.desc.localeCompare(b.desc));
}
const srcName = (d, t) => t.cartao ? (d.cartoes.find(c => c.id === t.cartao) || {}).nome || "Cartão" : t.conta ? (d.contas.find(c => c.id === t.conta) || {}).nome || "Conta" : "À vista";
function txRow(d, t, sel) {
  const r = respOf(t);
  return `<tr class="click" data-act="tx" data-id="${t.id}"><td class="c-main"><div class="tx-desc">${esc(t.desc)}</div><div class="tx-meta">${t.parc ? chip(`${t.parc.n}/${t.parc.t}`, "", "parc") : ""}${chip(srcName(d, t), t.cartao ? "#A78BFA" : "#7DD3FC")}${S.view === CASAL ? ownerChip(d, t.dono) : ""}${r === CASAL ? chip("dividido", UCOL.casal) : r !== t.dono ? chip("para " + userName(d, r), UCOL[r]) : ""}${t.nota ? chip(t.nota.slice(0, 24)) : ""}</div></td>
    <td class="c-sub">${esc(fmtDate(t.data))}${t.fatura && t.parc ? ` · fatura ${esc(ymLabel(t.fatura))}` : ""}</td>
    <td class="c-act" data-stop><select data-chg="txcat" data-id="${t.id}" aria-label="Categoria">${(t.valor > 0 ? CATS : catOpts().map(c => c[0])).map(c => `<option ${c === t.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></td>
    <td class="num c-val ${t.valor > 0 ? "good" : ""}">${esc(brl(t.valor))}</td></tr>`;
}
V.lancamentos = d => {
  const ym = S.ym || (S.ym = curYM()), f = S.flt, list = txFiltered(d), ent = sum(list.filter(isIncome), t => t.valor), sai = -sum(list.filter(isSpend), t => t.valor);
  const srcs = [["", "Todas as origens"], ["avista", "À vista / conta"], ...d.cartoes.map(c => [c.id, c.nome]), ...d.contas.map(c => [c.id, c.nome])];
  const shown = list.slice(0, S.txLimit || 150);
  return head("Lançamentos", `${list.length} lançamento(s)${f.all ? " em todos os meses" : " em " + esc(ymLong(ym))}`, `<div class="btns">${viewSwitch(d)}${monthNav(ym)}</div>`) +
  `<div class="grid g3" style="margin-bottom:14px">${kpi("Entradas", brl(ent), "", "trend_up", "good")}${kpi("Saídas", brl(sai), "Sem pagamento de fatura e investimento", "trend_down")}${kpi("Resultado", brl(ent - sai), "", "scale", ent - sai < 0 ? "bad" : "good")}</div>
  <div class="filters"><input type="search" placeholder="Buscar descrição, categoria ou nota" value="${esc(f.q || "")}" data-inp="fq" aria-label="Buscar">
    <select data-chg="fcat" aria-label="Categoria"><option value="">Todas as categorias</option>${CATS.map(c => `<option ${f.cat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <select data-chg="fsrc" aria-label="Origem">${srcs.map(([k, n]) => `<option value="${k}" ${f.src === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
    <select data-chg="ftipo" aria-label="Tipo">${[["", "Tudo"], ["out", "Só gastos"], ["in", "Só entradas"], ["parc", "Só parcelados"], ["casal", "Só do casal"]].map(([k, n]) => `<option value="${k}" ${f.tipo === k ? "selected" : ""}>${n}</option>`).join("")}</select>
    <label class="check small"><input type="checkbox" data-chg="fall" ${f.all ? "checked" : ""}> Todos os meses</label></div>
  ${list.length ? panel("", `<div class="scroll"><table class="resp"><thead><tr><th>Descrição</th><th>Data</th><th>Categoria</th><th class="num">Valor</th></tr></thead><tbody id="txbody">${shown.map(t => txRow(d, t)).join("")}</tbody></table></div>${list.length > shown.length ? `<div class="btns" style="justify-content:center;margin-top:10px"><button class="btn small" data-act="more">Mostrar mais ${Math.min(150, list.length - shown.length)}</button></div>` : ""}`)
    : empty("Nenhum lançamento aqui.", d.txs.length ? "Mude o mês ou os filtros." : "Importe um extrato ou lance o primeiro gasto.", `<button class="btn primary" data-act="add">${icon("plus")} Novo lançamento</button><button class="btn" data-go="importar">${icon("upload")} Importar extrato</button>`)}`;
};
Object.assign(CHG, {
  fq: el => { S.flt.q = el.value; clearTimeout(S._fq); S._fq = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('[data-inp="fq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 220); },
  fcat: el => { S.flt.cat = el.value; render(); }, fsrc: el => { S.flt.src = el.value; render(); }, ftipo: el => { S.flt.tipo = el.value; render(); }, fall: el => { S.flt.all = el.checked; render(); },
  txcat: el => recat(el.dataset.id, el.value),
});
ACT.more = () => { S.txLimit = (S.txLimit || 150) + 150; render(); };
ACT.tx = (a, e) => { if (e.target.closest("[data-stop]")) return; txModal(S.d.txs.find(t => t.id === a.dataset.id)); };
function recat(id, cat) {
  const d = S.d, t = d.txs.find(x => x.id === id); if (!t) return; const mk = merchantKey(t.desc), same = d.txs.filter(x => x.id !== id && merchantKey(x.desc) === mk && x.cat !== cat);
  commit(`Categoria de "${prettyName(t.desc)}" para ${cat}${same.length ? ` (+${same.length} parecidos)` : ""}`, d => {
    d.txs.find(x => x.id === id).cat = cat; if (mk) { d.regras[mk] = cat; d.txs.forEach(x => { if (merchantKey(x.desc) === mk) x.cat = cat; }); }
  });
}

/* ---------- lançamento rápido e edição ---------- */
function quickAdd(pre = {}) { txModal(null, pre); }
function txModal(t, pre = {}) {
  const d = S.d, edit = !!t, me = S.me || "u1";
  const x = t || {data: todayISO(), valor: 0, desc: "", cat: "Outros", dono: me, resp: "", ...pre};
  const tipo = x.valor > 0 ? "in" : "out", src = x.cartao ? "c:" + x.cartao : x.conta ? "a:" + x.conta : "cash";
  const srcOpts = [["cash", "Dinheiro / Pix sem conta"], ...d.contas.map(c => ["a:" + c.id, `${c.nome} (${userName(d, c.dono)})`]), ...d.cartoes.map(c => ["c:" + c.id, `Cartão ${c.nome} (${userName(d, c.dono)})`])];
  const m = openModal(`${mhead(edit ? "Editar lançamento" : "Novo lançamento")}
    <div class="seg" style="width:100%;margin-bottom:14px"><button data-tipo="out" class="${tipo === "out" ? "on" : ""}" style="flex:1;justify-content:center">Gasto</button><button data-tipo="in" class="${tipo === "in" ? "on" : ""}" style="flex:1;justify-content:center">Entrada</button></div>
    <form><input name="valor" class="inp money-in" inputmode="decimal" placeholder="R$ 0,00" value="${x.valor ? esc(Math.abs(x.valor).toFixed(2).replace(".", ",")) : ""}" autofocus aria-label="Valor">
    <div class="form2" style="margin-top:12px">
      <label class="f" style="grid-column:1/-1">Descrição<input name="desc" value="${esc(x.desc)}" placeholder="Ex.: Mercado Assaí" required></label>
      <label class="f">Categoria<select name="cat">${CATS.map(c => `<option ${c === x.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <label class="f">Data<input type="date" name="data" value="${esc(x.data)}"></label>
      <label class="f">Quem pagou<select name="dono">${d.users.map(u => `<option value="${u.id}" ${u.id === x.dono ? "selected" : ""}>${esc(u.nome)}</option>`).join("")}</select></label>
      <label class="f">De quem é o gasto<select name="resp"><option value="">Automático pela categoria</option>${ownerOpts(d).map(([k, n]) => `<option value="${k}" ${x.resp === k ? "selected" : ""}>${k === CASAL ? "Do casal (dividir)" : "Só de " + esc(n)}</option>`).join("")}</select></label>
      <label class="f">Pago com<select name="src">${srcOpts.map(([k, n]) => `<option value="${k}" ${k === src ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      ${edit ? `<label class="f">Nota<input name="nota" value="${esc(x.nota || "")}" placeholder="Opcional"></label>` : `<label class="f">Parcelas (cartão)<select name="parc">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 18, 24].map(n => `<option value="${n}">${n === 1 ? "À vista" : n + "x"}</option>`).join("")}</select></label>`}
    </div>
    <div class="foot">${edit ? `<button type="button" class="btn danger" data-del style="margin-right:auto">${icon("trash")} Excluir</button>` : ""}<button type="button" class="btn" data-act="close-modal">Cancelar</button><button class="btn primary">${icon("check")} ${edit ? "Salvar" : "Lançar"}</button></div></form>`);
  let tp = tipo;
  m.querySelectorAll("[data-tipo]").forEach(b => b.onclick = () => { tp = b.dataset.tipo; m.querySelectorAll("[data-tipo]").forEach(z => z.classList.toggle("on", z === b)); const cs = m.querySelector('[name="cat"]'); if (tp === "in" && !/rendas|entradas/.test(cs.value)) cs.value = "Outras entradas"; if (tp === "out" && /rendas|entradas/.test(cs.value)) cs.value = "Outros"; });
  const descEl = m.querySelector('[name="desc"]'), catEl = m.querySelector('[name="cat"]'); let catTouched = edit;
  catEl.onchange = () => catTouched = true;
  descEl.oninput = () => { if (!catTouched) catEl.value = categorize(descEl.value, tp === "in" ? 1 : -1, d.regras); };
  if (edit) m.querySelector("[data-del]").onclick = () => { closeModal(); commit(`Excluiu "${t.desc}"`, d => { d.txs = d.txs.filter(z => z.id !== t.id); }); };
  m.querySelector("form").onsubmit = e => {
    e.preventDefault(); const g = n => m.querySelector(`[name="${n}"]`)?.value ?? "";
    let v = parseNum(g("valor")); if (!v) return toast("Informe o valor.", {bad: true}); v = Math.abs(v) * (tp === "in" ? 1 : -1);
    const desc = g("desc").trim() || g("cat"), s = g("src"), base = {data: g("data") || todayISO(), desc, cat: g("cat"), dono: g("dono"), resp: g("resp") || undefined, nota: g("nota") || undefined, manual: true};
    if (s.startsWith("c:")) base.cartao = s.slice(2); else if (s.startsWith("a:")) base.conta = s.slice(2);
    closeModal();
    if (edit) return commit(`Editou "${desc}"`, d => { const z = d.txs.find(q => q.id === t.id); delete z.cartao; delete z.conta; delete z.resp; delete z.nota; Object.assign(z, base); if (z.cartao) { const c = d.cartoes.find(q => q.id === z.cartao); if (c && !z.parc) z.fatura = faturaDe(c, z.data); } else delete z.fatura; });
    const n = base.cartao ? +g("parc") || 1 : 1;
    commit(n > 1 ? `Lançou "${desc}" em ${n}x de ${brl(Math.abs(v) / n)}` : `Lançou "${desc}" ${brl(v)}`, d => {
      const c = base.cartao && d.cartoes.find(q => q.id === base.cartao), f0 = c ? faturaDe(c, base.data) : null, grupo = n > 1 ? uid() : undefined, each = round2(v / n);
      for (let k = 1; k <= n; k++) d.txs.push({id: uid(), ...base, valor: k === n ? round2(v - each * (n - 1)) : each, ...(c ? {fatura: addMonths(f0, k - 1)} : {}), ...(n > 1 ? {parc: {n: k, t: n}, grupo} : {})});
    });
  };
}
