const {chromium} = require('playwright'); const path = require('path');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1280, height: 860}});
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../dist/gestor-casal.html'));
  await p.fill('#n1', 'Matheus'); await p.fill('#n2', 'Ana'); await p.fill('#p1', 'senhaForte123'); await p.fill('#p2', 'senhaForte123'); await p.fill('#p3', 'provisoria1');
  await p.click('form[data-form="create"] button'); await p.waitForSelector('#rcode'); await p.click('.modal [data-act="close-modal"]');
  await p.evaluate(() => go('importar')); await p.selectOption('[data-chg="imp-dono"]', 'u2');
  await p.setInputFiles('[data-chg="imp-file"]', [path.resolve(__dirname, 'files/ana-nubank.ofx'), path.resolve(__dirname, 'files/ana-inter.ofx')]);
  await p.waitForSelector('[data-act="imp-go"]'); const pv = await p.textContent('main');
  ok(pv.includes('Banco identificado: Nubank') && pv.includes('Banco identificado: Inter'), 'identifica os dois bancos');
  ok(pv.includes('Criar conta Nubank') && pv.includes('Criar conta Inter'), 'sugere criar as contas dela');
  const cats = await p.evaluate(() => S.imp.rows.map(r => r.desc.slice(-14) + '=' + r.cat).join(' | ')); console.log('     ' + cats);
  ok(await p.evaluate(() => S.imp.rows.filter(r => r.valor < 0 && r.cat === 'Outros').length === 0), 'todas as saídas já com categoria');
  await p.click('[data-act="imp-go"]'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => S.d.contas.length === 2 && S.d.contas.every(c => c.dono === 'u2')), 'criou 2 contas da Ana: ' + await p.evaluate(() => S.d.contas.map(c => c.nome + ' ' + c.saldo).join(', ')));
  ok(await p.evaluate(() => S.d.txs.filter(t => t.conta === S.d.contas[0].id).length === 4 && S.d.txs.filter(t => t.conta === S.d.contas[1].id).length === 3), 'cada extrato foi para a conta certa');
  ok((await p.textContent('.modal')).includes('Importação concluída'), 'mostra resumo dos gastos');
  await p.click('.modal .foot .btn.primary'); ok(await p.evaluate(() => S.page === 'gastos' && S.ym === '2026-11'), 'abre Gastos de cada um no mês importado');
  const g = await p.textContent('main'); ok(g.includes('Categoria por categoria') && g.includes('Supermercado'), 'comparativo por categoria');
  ok(await p.evaluate(() => { const s = personSpend(S.d, '2026-11'); return Math.abs(s.u2.pagou - 865.3) < .01 && s.u1.total > 0; }), 'Matheus tem parte nas despesas do casal pagas por ela');
  // conta fixa com responsável fixo e dívida feita por um mas do casal
  await p.evaluate(() => go('fixas')); await p.click('[data-act="fix-new"]');
  await p.fill('.modal [name="nome"]', 'Condomínio'); await p.fill('.modal [name="valor"]', '320'); await p.fill('.modal [name="dia"]', '10');
  await p.selectOption('.modal [name="titular"]', 'u1'); await p.selectOption('.modal [name="resp"]', 'casal'); await p.selectOption('.modal [name="pagador"]', 'u2'); await p.click('.modal button.primary'); await p.waitForTimeout(300);
  await p.evaluate(() => go('dividas')); await p.click('[data-act="div-new"]'); await p.fill('.modal [name="nome"]', 'Empréstimo do sofá'); await p.fill('.modal [name="saldo"]', '2000'); await p.fill('.modal [name="parcela"]', '200'); await p.fill('.modal [name="restantes"]', '10');
  await p.selectOption('.modal [name="titular"]', 'u1'); await p.selectOption('.modal [name="resp"]', 'casal'); await p.selectOption('.modal [name="pagador"]', 'u1'); await p.click('.modal button.primary'); await p.waitForTimeout(300);
  ok((await p.textContent('main')).includes('feita por Matheus · do casal · Matheus paga'), 'dívida mostra quem fez, de quem é e quem paga');
  await p.evaluate(() => { S.ym = curYM(); go('fixas'); }); const fx = await p.textContent('main');
  ok(fx.includes('feita por Matheus · do casal · Ana paga'), 'conta mostra responsável fixo');
  await p.click('[data-act="fix-group"]'); const gp = await p.textContent('main'); ok(gp.includes('Ana paga') && gp.includes('Matheus paga'), 'agrupa por responsável');
  const cid = await p.evaluate(() => S.d.fixas[0].id); await p.click(`[data-act="pay"][data-id="${cid}"]`); await p.waitForTimeout(300);
  ok(await p.evaluate(id => S.d.pagos[curYM()][id].por === 'u2', cid), 'marcar como paga usa o responsável fixo (Ana), mesmo com Matheus logado');
  for (const pg of ['inicio', 'gastos', 'casal', 'economia', 'dividas', 'projecao', 'cartoes']) { await p.evaluate(g => go(g), pg); ok(!(await p.textContent('main')).includes('Algo deu errado'), 'tela ' + pg); }
  ok(!errs.length, 'sem erros ' + errs.join(' | '));
  await b.close();
})();
