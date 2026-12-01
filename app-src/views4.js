/* ============================================================
   Telas: acerto do casal, onde economizar, histórico, configurações
   ============================================================ */
V.casal = d => {
  const st = settlement(d), [u1, u2] = d.users, ym = curYM(), items = (st.porMes[ym] || []).sort((a, b) => b.deve - a.deve);
  const casalMes = st.casalTot[ym] || 0, regra = {proporcional: "proporcional à renda", igual: "meio a meio", custom: "personalizada"}[d.cfg.divisao];
  const paidBy = id => sum(d.txs.filter(t => isSpend(t) && tm(t) === ym && respOf(t) === CASAL && t.dono === id), t => -t.valor);
  const pu1 = paidBy("u1"), pu2 = paidBy("u2"), hist = [...d.acertos].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);
  return head("Acerto do casal", `Despesas do casal divididas ${regra}. Quem pagou mais recebe a diferença.`) +
  `<div class="hero glass"><div class="hero-grid"><div>
    <span class="status ${st.devedor ? "apertado" : "ok"}">${icon(st.devedor ? "scale" : "check")} ${st.devedor ? "Tem acerto pendente" : "Tudo acertado"}</span>
    <div class="lbl" style="margin-top:12px">${st.devedor ? `${esc(userName(d, st.devedor))} deve para ${esc(userName(d, st.credor))}` : "Ninguém deve nada"}</div>
    <div class="val">${esc(brl(st.valor))}</div>
    <div class="expl">Conta tudo o que cada um pagou de despesas do casal e gastos do outro, menos os acertos já feitos.</div>
    <div class="pills">${d.users.map(u => `<div class="pill"><span style="color:${UCOL[u.id]}">●</span> ${esc(u.nome)} paga<b>${pct(u.id === "u1" ? st.s1 : st.s2)}</b></div>`).join("")}<div class="pill">Casal este mês<b>${esc(brl0(casalMes))}</b></div></div>
  </div><div class="btns">${st.devedor ? `<button class="btn primary" data-act="acerto" data-v="${st.valor}">${icon("check")} Registrar acerto</button>` : ""}<button class="btn" data-act="acerto" data-v="0">${icon("plus")} Outro valor</button></div></div></div>
  <div class="cols" style="margin-top:18px"><div>
    ${panel(`${icon("users")} Renda e divisão`, `<div class="form2">${d.users.map(u => `<label class="f">Salário de ${esc(u.nome)}<input class="inp" inputmode="decimal" value="${num(u.salario) || ""}" data-chg="renda" data-id="${u.id}" data-k="salario" placeholder="0,00"></label><label class="f">Outras rendas de ${esc(u.nome)}<input class="inp" inputmode="decimal" value="${num(u.extras) || ""}" data-chg="renda" data-id="${u.id}" data-k="extras" placeholder="0,00"></label>`).join("")}</div>
      <label class="f">Como dividir as despesas do casal<select data-chg="divisao"><option value="proporcional" ${d.cfg.divisao === "proporcional" ? "selected" : ""}>Proporcional à renda (mais justo)</option><option value="igual" ${d.cfg.divisao === "igual" ? "selected" : ""}>Meio a meio</option><option value="custom" ${d.cfg.divisao === "custom" ? "selected" : ""}>Personalizado</option></select></label>
      ${d.cfg.divisao === "custom" ? `<label class="f">Parte de ${esc(u1.nome)} (%)<input class="inp" inputmode="decimal" value="${num(d.cfg.pctU1)}" data-chg="pctu1"></label>` : ""}
      <p class="tiny muted" style="margin:0">Aluguel, condomínio, contas da casa, mercado e pets entram como do casal automaticamente. Dá para mudar em cada lançamento.</p>
      ${salaryPanel(d)}`)}
    ${panel(`${icon("list")} O que gerou o acerto em ${esc(MESES[+ym.slice(5) - 1])}`, items.length ? items.slice(0, 12).map(i => `<div class="row"><div class="left">${uAvatar(d, i.payer, 1)}<div style="min-width:0"><div class="n">${esc(i.nome)}</div><div class="d">${esc(userName(d, i.payer))} pagou ${esc(brl(i.v))}${i.resp === CASAL ? " do casal" : " de " + esc(userName(d, i.resp))}</div></div></div><div class="a small">${esc(userName(d, i.other))} deve ${esc(brl(i.deve))}</div></div>`).join("") : empty("Nada dividido neste mês ainda."))}
  </div><div>
    ${panel(`${icon("scale")} Quem pagou o quê do casal (${esc(ymLabel(ym))})`, casalMes ? d.users.map(u => { const p = u.id === "u1" ? pu1 : pu2, devia = casalMes * (u.id === "u1" ? st.s1 : st.s2); return `<div class="brow"><div class="bt"><span>${uAvatar(d, u.id, 1)}</span><span style="flex:1;margin-left:8px"><b>${esc(u.nome)}</b> pagou ${esc(brl(p))}</span><span class="small muted">parte: ${esc(brl(devia))}</span></div><div class="btrack">${bar(casalMes ? p / casalMes : 0, UCOL[u.id])}</div></div>`; }).join("") : empty("Sem despesas do casal neste mês."))}
    ${panel(`${icon("clock")} Acertos feitos`, hist.length ? hist.map(a => `<div class="row"><div class="left">${uAvatar(d, a.de, 1)}<div style="min-width:0"><div class="n">${esc(userName(d, a.de))} pagou ${esc(userName(d, a.para))}</div><div class="d">${esc(fmtDate(a.data))}${a.nota ? " · " + esc(a.nota) : ""}</div></div></div><div class="right"><div class="a">${esc(brl(num(a.valor)))}</div><button class="btn icon ghost" data-act="acerto-del" data-id="${a.id}" aria-label="Excluir">${icon("trash")}</button></div></div>`).join("") : empty("Nenhum acerto registrado."))}
  </div></div>`;
};
Object.assign(CHG, {
  renda: el => { const v = num(parseNum(el.value)), u = S.d.users.find(x => x.id === el.dataset.id); commit(`Renda de ${u.nome} atualizada`, d => { d.users.find(x => x.id === u.id)[el.dataset.k] = v; }, {quiet: true}); },
  divisao: el => commit(`Divisão do casal: ${el.value}`, d => { d.cfg.divisao = el.value; }, {quiet: true}),
  pctu1: el => commit("Divisão personalizada atualizada", d => { d.cfg.pctU1 = clamp(num(parseNum(el.value)), 0, 100); }, {quiet: true}),
});
Object.assign(ACT, {
  acerto: a => { const st = settlement(S.d); formModal("Registrar acerto", [{k: "de", l: "Quem pagou", t: "select", opts: ownerOpts(S.d, false), def: st.devedor || "u2"}, {k: "para", l: "Para quem", t: "select", opts: ownerOpts(S.d, false), def: st.credor || "u1"}, {k: "valor", l: "Valor (R$)", t: "number", def: +a.dataset.v || "", req: true}, {k: "data", l: "Data", t: "date", def: todayISO()}, {k: "nota", l: "Nota", ph: "Ex.: Pix", full: true}], null, v => { if (v.de === v.para) return toast("Escolha pessoas diferentes.", {bad: true}); commit(`${userName(S.d, v.de)} acertou ${brl(v.valor)} com ${userName(S.d, v.para)}`, d => d.acertos.push({id: uid(), ...v})); }); },
  "acerto-del": a => commit("Excluiu um acerto", d => { d.acertos = d.acertos.filter(x => x.id !== a.dataset.id); }),
});

/* ---------- onde economizar ---------- */
V.economia = d => {
  const v = S.view, e = economy(d, v), ac = d.economia || {};
  return head("Onde economizar", e.meses.length ? `Levantamento feito com ${e.meses.length} mês(es) de extratos e faturas (${e.meses.map(ymLabel).join(", ")}).` : "Importe pelo menos um mês de extratos para o levantamento ficar preciso.", viewSwitch(d)) +
  `<div class="hero glass"><div class="hero-grid"><div>
    <div class="lbl">${icon("cut")} Dá para economizar por mês</div><div class="bigsave grad">${esc(brl(e.potencial))}</div>
    <div class="expl">São <b>${esc(brl(e.potencial * 12))}</b> por ano. Marque o que vocês topam fazer: ${e.escolhido ? `o escolhido soma <b class="good">${esc(brl(e.escolhido))}/mês</b>, e guardando no CDB vira <b class="good">${esc(brl(e.rende12))}</b> em 12 meses.` : "o app soma e mostra quanto isso rende guardado."}</div>
    ${e.renda ? `<div class="pills"><div class="pill">Gasto médio<b>${esc(brl0(e.total))}</b></div><div class="pill">Necessidades<b>${pct(e.needs / e.renda)}</b></div><div class="pill">Desejos<b>${pct(e.wants / e.renda)}</b></div><div class="pill">Sobra média<b>${pct(Math.max(0, 1 - e.total / e.renda))}</b></div></div>` : ""}
  </div>${e.escolhido ? `<div class="btns"><button class="btn primary" data-act="eco-meta">${icon("piggy")} Criar meta com isso</button></div>` : ""}</div></div>` +
  (e.ops.length ? panel(`${icon("spark")} Oportunidades (${e.ops.length})`, e.ops.map(o => `<div class="opp ${ac[o.id] ? "done" : ""}">${tick(!!ac[o.id], "eco", o.id)}<div><div class="t">${icon(o.icon)} ${esc(o.titulo)} ${chip(o.nivel, o.nivel === "fácil" ? "#5EEAD4" : o.nivel === "médio" ? "#FCD34D" : "#FB7185")}</div><div class="d">${esc(o.detalhe)}</div>${o.itens && o.itens.length ? `<div class="tx-meta" style="margin-top:6px">${o.itens.slice(0, 6).map(([n, val]) => chip(`${n} ${brl0(val)}`)).join("")}</div>` : ""}</div><div class="v">${esc(brl0(o.mensal))}<small>por mês · ${esc(brl0(o.anual))}/ano</small></div></div>`).join("")) : empty("Nada gritante por aqui.", e.meses.length ? "Os gastos estão equilibrados. Continuem assim!" : "Importe extratos e faturas para eu achar onde dá para economizar.", e.meses.length ? "" : `<button class="btn primary" data-go="importar">${icon("upload")} Importar</button>`)) +
  `<div class="cols half" style="margin-top:14px">${panel(`${icon("trend_down")} Maiores gastos (média por mês)`, Object.entries(catAvg(d, v).porCat).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([c, val]) => `<div class="brow"><div class="bt"><b>${esc(c)}</b><span>${esc(brl(val))}</span></div><div class="btrack">${bar(e.total ? val / e.total : 0, CAT_COLOR[c])}</div></div>`).join("") || empty("Sem dados."))}
    ${panel(`${icon("repeat")} Assinaturas e cobranças que se repetem`, recurring(d, v).slice(0, 8).map(r => `<div class="row"><div class="left"><div style="min-width:0"><div class="n">${esc(r.nome)}</div><div class="d">${esc(r.cat)} · ${r.meses} meses</div></div></div><div class="a">${esc(brl(r.valor))}</div></div>`).join("") || empty("Nenhuma encontrada."))}</div>`;
};
Object.assign(ACT, {
  eco: a => { const id = a.dataset.id; commit(S.d.economia[id] ? "Desmarcou uma economia" : "Marcou uma economia para fazer", d => { d.economia[id] = !d.economia[id]; if (!d.economia[id]) delete d.economia[id]; }, {quiet: true}); },
  "eco-meta": () => { const e = economy(S.d, S.view); metaForm(null, {nome: "Economia do casal", alvo: Math.round(e.escolhido * 12), prazo: addMonths(curYM(), 12)}); },
});

/* ---------- histórico ---------- */
V.historico = d => {
  const byDay = {}; d.log.slice(0, 200).forEach(l => (byDay[l.t.slice(0, 10)] = byDay[l.t.slice(0, 10)] || []).push(l));
  return head("Histórico", "Tudo o que cada um mudou, com data e hora.", S.undo.length ? `<button class="btn" data-act="undo">${icon("undo")} Desfazer: ${esc(S.undo[S.undo.length - 1].txt.slice(0, 40))}</button>` : "") +
  (d.log.length ? Object.entries(byDay).map(([day, ls]) => sec(day === todayISO() ? "Hoje" : fmtDate(day)) + panel("", `<div class="timeline">${ls.map(l => `<div class="row"><div class="left">${uAvatar(d, l.u, 1)}<div style="min-width:0"><div class="n">${esc(l.txt)}</div><div class="d">${esc(userName(d, l.u))} · ${esc(new Date(l.t).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}))}</div></div></div></div>`).join("")}</div>`)).join("") : empty("Nada por aqui ainda."));
};

/* ---------- configurações ---------- */
V.config = d => {
  const rules = Object.entries(d.regras);
  return head("Configurações", "Perfis, senhas, segurança, preferências e backup.") +
  `<div class="cols half"><div>
    ${panel(`${icon("users")} Perfis`, d.users.map(u => `<div class="row"><div class="left">${uAvatar(d, u.id)}<div style="min-width:0"><div class="n">${esc(u.nome)}${u.id === S.me ? ` <span class="chip">você</span>` : ""}</div><div class="d">Renda ${esc(brl(income(u)))} · recebe dia ${num(u.diaPag) || "?"}</div></div></div><div class="btns"><button class="btn small" data-act="user-edit" data-id="${u.id}">${icon("edit")} Editar</button></div></div>`).join(""))}
    ${panel(`${icon("shield")} Segurança`, `<div class="small muted" style="margin-bottom:12px">Cada um entra com a própria senha. A chave do cofre é aleatória e fica guardada embrulhada pela senha de cada um (PBKDF2 com 310 mil rodadas e AES-256-GCM). Sem uma das senhas ou o código de recuperação, ninguém abre.</div>
      <div class="btns"><button class="btn" data-act="pw-me">${icon("key")} Trocar minha senha</button><button class="btn" data-act="pw-other">${icon("users")} Nova senha provisória para ${esc(d.users.find(u => u.id !== S.me).nome)}</button><button class="btn" data-act="rec-new">${icon("sync")} Gerar novo código de recuperação</button></div>
      <label class="f" style="margin-top:14px">Bloquear sozinho depois de (minutos)<input class="inp" inputmode="numeric" value="${num(d.cfg.autoLockMin)}" data-chg="cfg" data-k="autoLockMin"></label>`)}
    ${panel(`${icon("target")} Preferências`, `<div class="form2"><label class="f">Guardar todo mês (% da renda)<input class="inp" inputmode="decimal" value="${num(d.cfg.poupancaMeta)}" data-chg="cfg" data-k="poupancaMeta"></label><label class="f">Reserva de emergência (meses)<input class="inp" inputmode="numeric" value="${num(d.cfg.reservaMeses)}" data-chg="cfg" data-k="reservaMeses"></label></div><p class="tiny muted" style="margin:0">O valor a guardar sai do "livre para gastar" do início.</p>`)}
  </div><div>
    ${V.extraConfig ? V.extraConfig(d) : ""}
    ${panel(`${icon("download")} Backup`, `<p class="small muted" style="margin-top:0">O arquivo de backup continua criptografado: só abre com a senha de um de vocês. Na versão na nuvem, ele vai sozinho para o Google Drive todo dia.</p>
      <div class="btns"><button class="btn primary" data-act="backup">${icon("download")} Baixar backup</button><label class="btn">${icon("upload")} Restaurar<input type="file" accept=".gfcasal,.json" hidden data-chg="restore"></label><button class="btn" data-act="csv">${icon("file")} Exportar lançamentos (CSV)</button></div>`)}
    ${panel(`${icon("layers")} Regras de categoria aprendidas (${rules.length})`, rules.length ? rules.slice(0, 40).map(([k, c]) => `<div class="row"><div class="left"><div class="n small">${esc(k)}</div></div><div class="right">${chip(c, CAT_COLOR[c])}<button class="btn icon ghost" data-act="rule-del" data-k="${esc(k)}" aria-label="Apagar regra">${icon("x")}</button></div></div>`).join("") : `<p class="small muted" style="margin:0">Quando você muda a categoria de um lançamento, o app aprende e aplica nos próximos.</p>`)}
    ${panel(`${icon("trash")} Zona de perigo`, `<div class="btns"><button class="btn danger" data-act="wipe">${icon("trash")} Apagar o cofre deste navegador</button></div>`)}
  </div></div>`;
};
CHG.cfg = el => commit(`Preferência ${el.dataset.k} = ${el.value}`, d => { d.cfg[el.dataset.k] = num(parseNum(el.value)); }, {quiet: true});
Object.assign(ACT, {
  "user-edit": a => { const u = S.d.users.find(x => x.id === a.dataset.id); formModal(`Perfil de ${u.nome}`, [{k: "nome", l: "Nome", req: true}, {k: "salario", l: "Salário líquido (R$)", t: "number"}, {k: "extras", l: "Outras rendas (R$)", t: "number"}, {k: "diaPag", l: "Dia que recebe", t: "number", step: "1"}], u, v => { if (S.vault && S.vault.slots[u.id]) S.vault.slots[u.id].nome = v.nome; commit(`Editou o perfil de ${v.nome}`, d => Object.assign(d.users.find(x => x.id === u.id), v)); }); },
  "pw-me": () => askNewPassword(S.me, false),
  "pw-other": () => {
    const o = S.d.users.find(u => u.id !== S.me);
    const m = openModal(`${mhead(`Senha provisória para ${o.nome}`)}<p class="muted small">Use se ${esc(o.nome)} esqueceu a senha. No próximo acesso o app pede para criar uma senha nova.</p><label class="f">Senha provisória<input type="password" id="tp" autocomplete="off"></label><div class="foot"><button class="btn" data-act="close-modal">Cancelar</button><button class="btn primary" id="tok">Salvar</button></div>`);
    m.querySelector("#tok").onclick = async () => { const p = $("#tp").value; if (p.length < 6) return toast("Use pelo menos 6 caracteres.", {bad: true}); if (S.demo) { closeModal(); return toast("No modo exemplo nada é salvo."); } S.vault.slots[o.id] = {...(await wrapFor(await rawKey(), p)), nome: o.nome, temp: true}; Vault.write(S.vault); closeModal(); commit(`Criou senha provisória para ${o.nome}`, () => {}, {quiet: true}); toast("Senha provisória salva."); };
  },
  "rec-new": async () => { if (S.demo) return toast("No modo exemplo nada é salvo."); const code = recoveryCode(); S.vault.slots.rec = await wrapFor(await rawKey(), code.replace(/-/g, "")); Vault.write(S.vault); commit("Gerou novo código de recuperação", () => {}, {quiet: true}); showRecovery(code); },
  "rule-del": a => commit(`Apagou a regra "${a.dataset.k}"`, d => { delete d.regras[a.dataset.k]; }),
  backup: async () => {
    if (S.demo) return toast("No modo exemplo não há cofre para salvar.");
    await persist(); download(`gestor-casal-${todayISO()}.gfcasal`, JSON.stringify(Vault.read()), "application/json"); toast("Backup baixado (criptografado).");
  },
  csv: () => { const d = S.d, rows = [["data", "descricao", "valor", "categoria", "quem pagou", "de quem", "origem", "parcela", "fatura"], ...d.txs.sort((a, b) => a.data.localeCompare(b.data)).map(t => [t.data, t.desc, String(t.valor).replace(".", ","), t.cat, userName(d, t.dono), respOf(t) === CASAL ? "Casal" : userName(d, respOf(t)), srcName(d, t), t.parc ? `${t.parc.n}/${t.parc.t}` : "", t.fatura || ""])]; download(`lancamentos-${todayISO()}.csv`, "﻿" + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n"), "text/csv"); },
  wipe: () => confirmModal("Apagar o cofre deste navegador?", "Apaga todos os dados deste aparelho. Baixe um backup antes se quiser guardar. Não dá para desfazer.", "Apagar tudo", () => { localStorage.removeItem(VKEY); lock(); toast("Cofre apagado deste navegador."); }, true),
});
function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

/* ---------- gastos de cada um ---------- */
V.gastos = d => {
  const ym = S.ym || (S.ym = curYM()), ps = personSpend(d, ym), av = personAvg(d, 3), [u1, u2] = d.users;
  const cats = [...new Set([...Object.keys(ps.u1.cats), ...Object.keys(ps.u2.cats)])].map(c => [c, ps.u1.cats[c] || 0, ps.u2.cats[c] || 0]).sort((a, b) => (b[1] + b[2]) - (a[1] + a[2]));
  const maxC = Math.max(1, ...cats.flatMap(c => [c[1], c[2]])), isCur = ym === curYM(), pace = isCur ? +todayISO().slice(8, 10) / daysIn(ym) : 1;
  const card = u => { const p = ps[u.id], a = av.porPessoa[u.id].total, prev = isCur && pace > .2 ? p.total / pace : p.total, delta = a ? (prev - a) / a : 0, renda = income(u);
    return `<div class="kpi glass"><div class="top">${uAvatar(d, u.id, 1)}<b style="color:var(--text);font-size:15px">${esc(u.nome)}</b></div>
      <div class="v">${esc(brl(p.total))}</div><div class="s">${renda ? pct(p.total / renda) + " da renda · " : ""}${a ? `${isCur ? "no ritmo vai a " + esc(brl0(prev)) + ", " : ""}<b class="${delta > .1 ? "bad" : delta < -.05 ? "good" : ""}">${delta >= 0 ? "+" : ""}${pct(delta)}</b> da média` : "sem média ainda"}</div>
      <div class="btrack">${bar(p.total ? p.proprio / p.total : 0, UCOL[u.id])}</div>
      <dl class="kv"><dt>Gastos só ${u.id === "u2" ? "dela" : "dele"}</dt><dd>${esc(brl(p.proprio))}</dd><dt>Parte nas contas do casal</dt><dd>${esc(brl(p.casal))}</dd><dt>Saiu das contas e cartões ${u.id === "u2" ? "dela" : "dele"}</dt><dd>${esc(brl(p.pagou))}</dd></dl></div>`; };
  const changes = u => Object.entries(ps[u.id].cats).map(([c, v]) => { const a = av.porPessoa[u.id].cats[c] || 0, pv = isCur && pace > .2 ? v / pace : v; return [c, pv, a, pv - a]; }).filter(x => x[2] > 30 && x[3] > x[2] * .2).sort((a, b) => b[3] - a[3]).slice(0, 4);
  const lugares = u => Object.entries(ps[u.id].lugares).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const fontes = u => Object.entries(ps[u.id].fontes).sort((a, b) => b[1] - a[1]);
  const eco = u => economy(d, u.id).ops.slice(0, 3);
  const anyData = ps.u1.total + ps.u2.total > 0;
  return head("Gastos de cada um", `${esc(ymLong(ym))}. Conta o que é de cada um mais a parte de cada um nas despesas do casal, venha de qual banco ou cartão vier.`, monthNav(ym)) +
  (!anyData ? empty("Sem gastos neste mês.", "Importe os extratos e faturas de vocês dois.", `<button class="btn primary" data-go="importar">${icon("upload")} Importar</button>`) :
  `<div class="cols half">${card(u1)}${card(u2)}</div>` +
  panel(`${icon("layers")} Categoria por categoria`, `<div class="legend" style="margin:0 0 10px">${d.users.map(u => `<span><i style="background:${UCOL[u.id]}"></i>${esc(u.nome)}</span>`).join("")}</div>` + cats.map(([c, a, b]) => `<div class="brow"><div class="bt"><b>${esc(c)}</b><span class="small"><span style="color:${UCOL.u1}">${esc(brl0(a))}</span> · <span style="color:${UCOL.u2}">${esc(brl0(b))}</span></span></div><div style="display:grid;gap:4px;margin-top:6px">${bar(a / maxC, UCOL.u1)}${bar(b / maxC, UCOL.u2)}</div></div>`).join("")) +
  `<div class="cols half" style="margin-top:14px">${d.users.map(u => `<div>${panel(`<span style="color:${UCOL[u.id]}">●</span> O que mais pesou para ${esc(u.nome)}`, (changes(u).length ? `<div class="small muted" style="margin-bottom:4px">Acima da média:</div>` + changes(u).map(([c, pv, a]) => `<div class="alert warn"><div class="ai">${icon("trend_up")}</div><div style="flex:1"><div class="n">${esc(c)}</div><div class="d">${isCur ? "No ritmo vai a " : ""}${esc(brl(pv))} contra média de ${esc(brl(a))}</div></div></div>`).join("") : `<div class="small muted">Nenhuma categoria muito acima da média.</div>`) +
    `<div class="sec">Maiores gastos só ${u.id === "u2" ? "dela" : "dele"}</div>` + (lugares(u).map(([n, v]) => `<div class="row"><span class="ell">${esc(n)}</span><b class="nowrap">${esc(brl(v))}</b></div>`).join("") || `<div class="small muted">Nada só ${u.id === "u2" ? "dela" : "dele"} neste mês.</div>`) +
    `<div class="sec">Por banco e cartão</div>` + (fontes(u).map(([n, v]) => `<div class="row"><span>${esc(n)}</span><b>${esc(brl(v))}</b></div>`).join("") || `<div class="small muted">Nenhum gasto saiu das contas ${u.id === "u2" ? "dela" : "dele"}.</div>`) +
    (eco(u).length ? `<div class="sec">Onde ${esc(u.nome)} pode economizar</div>` + eco(u).map(o => `<div class="row"><span>${icon(o.icon)} ${esc(o.titulo)}</span><b class="good nowrap">${esc(brl0(o.mensal))}/mês</b></div>`).join("") : ""))}</div>`).join("")}</div>`);
};

/* ---------- salário identificado no extrato ---------- */
let SAL_PEND = null;
function salaryPanel(d) {
  return `<div class="sal-box" style="margin-top:14px;border-top:1px solid var(--line, rgba(255,255,255,.08));padding-top:12px"><div class="small" style="font-weight:600;margin-bottom:6px">${icon("check")} Salário conferido pelo extrato</div>${d.users.map(u => {
    const sc = salaryCheck(d, u.id);
    if (!sc) return `<div class="row"><div class="left">${uAvatar(d, u.id, 1)}<div style="min-width:0"><div class="n">${esc(u.nome)}</div><div class="d">Ainda não identificado. Importe um extrato em que o salário aparece.</div></div></div><div class="right"><button class="btn small" data-act="sal-find" data-id="${u.id}">Procurar</button></div></div>`;
    const hist = sc.hist.map(([m, v]) => `<span class="chip ${sc.base && Math.abs(v - sc.base) > sc.base * .03 ? "warn" : ""}" title="${esc(brl(v))}">${esc(MESES[+m.slice(5) - 1].slice(0, 3))} ${esc(brl0(v))}</span>`).join(" ");
    return `<div class="row"><div class="left">${uAvatar(d, u.id, 1)}<div style="min-width:0"><div class="n">${esc(u.nome)} · base ${esc(brl(sc.base))}</div><div class="d">${sc.got ? `Este mês: ${esc(brl(sc.got))}${sc.off ? ` <b class="${sc.diff < 0 ? "bad" : "good"}">(${sc.diff > 0 ? "+" : ""}${esc(brl(sc.diff))})</b>` : " · igual à base"}` : `Este mês ainda não caiu (dia ${num(u.diaPag) || "?"})`}</div><div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px">${hist}</div></div></div><div class="right"><button class="btn small ghost" data-act="sal-forget" data-id="${u.id}" title="Escolher outro crédito como salário">Trocar</button></div></div>`;
  }).join("")}</div>`;
}
/* bloco no resumo da importação */
function salaryBox(d, dono, sel) {
  const f = findSalary(d, dono), u = d.users.find(x => x.id === dono); if (!f || !u) return "";
  if (!f.known) { SAL_PEND = {uid: dono, mk: f.mk, valor: f.valor, dia: f.dia}; return `<div class="note" style="margin:12px 0">${icon("spark")} <b>Achei o salário de ${esc(u.nome)}?</b> ${esc(prettyName(f.last.desc))}: ${esc(brl(f.valor))} em ${esc(fmtDate(f.last.data))}${f.n > 1 ? ` (aparece em ${f.n} meses)` : ""}.<div class="btns" style="margin-top:8px"><button class="btn small primary" data-act="sal-yes">${icon("check")} Sim, guardar como base</button><button class="btn small ghost" data-act="sal-no">Não é salário</button></div></div>`; }
  const sc = salaryCheck(d, dono, f.lastYm); if (!sc) return "";
  if (!sc.off) return `<div class="note" style="margin:12px 0">${icon("check")} Salário de ${esc(u.nome)} conferido: ${esc(brl(sc.got))} em ${esc(ymLabel(f.lastYm))}, igual à base.</div>`;
  SAL_PEND = {uid: dono, mk: f.mk, valor: sc.got, dia: f.dia, update: true};
  return `<div class="note warn" style="margin:12px 0">${icon("alert")} Salário de ${esc(u.nome)} em ${esc(ymLabel(f.lastYm))}: ${esc(brl(sc.got))}, base ${esc(brl(sc.base))} (${sc.diff > 0 ? "+" : ""}${esc(brl(sc.diff))}).<div class="btns" style="margin-top:8px"><button class="btn small" data-act="sal-yes">Usar ${esc(brl(sc.got))} como nova base</button></div></div>`;
}
function salaryAsk(uid) {
  const d = S.d, f = findSalary(d, uid), u = d.users.find(x => x.id === uid);
  if (!f) return toast(`Não achei o salário de ${u.nome} nos extratos. Importe um extrato da conta em que ele cai.`, {bad: true});
  SAL_PEND = {uid, mk: f.mk, valor: f.valor, dia: f.dia};
  openModal(`${mhead(`Salário de ${u.nome}`)}<p class="muted" style="margin-top:0">Achei este crédito no extrato:</p>
    <div class="kpi glass" style="margin-bottom:12px"><div class="top"><div class="ic">${icon("trend_up")}</div>${esc(prettyName(f.last.desc))}</div><div class="v">${esc(brl(f.valor))}</div><div class="tiny muted">Último em ${esc(fmtDate(f.last.data))}${f.n > 1 ? ` · aparece em ${f.n} meses` : ""}</div></div>
    <p class="small muted">Se for o salário, esse valor vira a base de ${esc(u.nome)} para planejar os próximos meses, e o app avisa se vier diferente ou atrasar.</p>
    <div class="foot"><button class="btn ghost" data-act="sal-no">Não é salário</button><button class="btn primary" data-act="sal-yes">${icon("check")} É o salário</button></div>`);
}
Object.assign(ACT, {
  "sal-find": a => salaryAsk(a.dataset.id),
  "sal-yes": () => {
    const p = SAL_PEND; if (!p) return; SAL_PEND = null; closeModal(); const nome = userName(S.d, p.uid);
    commit(p.update ? `Base do salário de ${nome} atualizada para ${brl(p.valor)}` : `Salário de ${nome} identificado: ${brl(p.valor)}`, d => {
      const u = d.users.find(x => x.id === p.uid); u.salario = p.valor; u.salKey = p.mk; if (p.dia) u.diaPag = p.dia; u.salNo = (u.salNo || []).filter(k => k !== p.mk);
      d.regras[p.mk] = "Salário e rendas";
      d.txs.forEach(t => { if (t.valor > 0 && t.dono === p.uid && !t.cartao && salKeyOf(t) === p.mk) t.cat = "Salário e rendas"; });
    });
  },
  "sal-no": () => { const p = SAL_PEND; if (!p) return; SAL_PEND = null; closeModal(); commit(`Marcou que não é o salário de ${userName(S.d, p.uid)}`, d => { const u = d.users.find(x => x.id === p.uid); u.salNo = [...new Set([...(u.salNo || []), p.mk])]; if (u.salKey === p.mk) delete u.salKey; }, {quiet: true}); salaryAsk(p.uid); },
  "sal-forget": a => commit(`Vai escolher de novo o salário de ${userName(S.d, a.dataset.id)}`, d => { const u = d.users.find(x => x.id === a.dataset.id); if (u.salKey) u.salNo = [...new Set([...(u.salNo || []), u.salKey])]; delete u.salKey; }),
});
