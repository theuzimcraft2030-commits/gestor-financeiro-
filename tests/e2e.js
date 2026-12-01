const {chromium} = require('playwright'); const path = require('path');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({viewport: {width: 1280, height: 860}}); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../dist/gestor-casal.html'); await p.goto(url);
  await p.fill('#n1', 'Matheus'); await p.fill('#n2', 'Ana'); await p.fill('#p1', 'senhaForte123'); await p.fill('#p2', 'senhaForte123'); await p.fill('#p3', 'provisoria1');
  await p.click('form[data-form="create"] button'); await p.waitForSelector('#rcode'); const code = await p.textContent('#rcode'); ok(/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/.test(code), 'código de recuperação ' + code);
  await p.click('.modal [data-act="close-modal"]');
  const raw = await p.evaluate(() => localStorage.getItem('gestor_casal_v4')); ok(!raw.includes('Matheus"') || !raw.includes('senha'), 'cofre gravado'); ok(!/salario|txs/.test(raw), 'dados não aparecem em texto no navegador');
  // renda
  await p.evaluate(() => go('casal')); await p.fill('[data-chg="renda"][data-id="u1"][data-k="salario"]', '5000'); await p.press('[data-chg="renda"][data-id="u1"][data-k="salario"]', 'Tab');
  await p.waitForTimeout(300); await p.fill('[data-chg="renda"][data-id="u2"][data-k="salario"]', '4000'); await p.press('[data-chg="renda"][data-id="u2"][data-k="salario"]', 'Tab'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => S.d.users[0].salario === 5000 && S.d.users[1].salario === 4000), 'renda salva');
  // cartão + importar fatura
  await p.evaluate(() => go('importar')); await p.click('[data-act="imp-tipo"][data-v="fatura"]');
  await p.selectOption('[data-chg="imp-alvo"]', '__new'); await p.fill('.modal [name="nome"]', 'Roxinho'); await p.fill('.modal [name="limite"]', '5000'); await p.fill('.modal [name="fecha"]', '3'); await p.fill('.modal [name="vence"]', '10');
  await p.click('.modal button.primary'); await p.waitForTimeout(400);
  await p.fill('[data-chg="imp-fat"]', '2026-12'); await p.dispatchEvent('[data-chg="imp-fat"]', 'change');
  await p.setInputFiles('[data-chg="imp-file"]', path.resolve(__dirname, 'files/fatura-nubank.csv')); await p.waitForSelector('[data-act="imp-go"]');
  const preview = await p.textContent('main'); ok(preview.includes('parcela 2/12'), 'parcela detectada na prévia'); ok(preview.includes('lugar novo'), 'marca lugares novos');
  await p.click('[data-act="imp-go"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => S.page === 'faturas' && S.d.txs.length === 5), 'fatura importada (5 itens)');
  const fat = await p.textContent('main'); ok(fat.includes('692,30') || fat.includes('693'), 'total da fatura: ' + (fat.match(/R\$ [\d.,]+/) || [])[0]);
  ok(fat.includes('Faltam 10 parcela'), 'parcelas futuras calculadas');
  // importar de novo = duplicados
  await p.evaluate(() => go('importar')); await p.click('[data-act="imp-tipo"][data-v="fatura"]');
  await p.fill('[data-chg="imp-fat"]', '2026-12'); await p.dispatchEvent('[data-chg="imp-fat"]', 'change');
  await p.setInputFiles('[data-chg="imp-file"]', path.resolve(__dirname, 'files/fatura-nubank.csv')); await p.waitForSelector('[data-act="imp-go"]');
  ok((await p.textContent('main')).includes('5 repetido(s) ignorado(s)'), 'reimportação marca repetidos'); await p.click('[data-act="imp-cancel"]');
  // lançamento rápido parcelado + desfazer
  await p.keyboard.press('n'); await p.fill('.modal [name="valor"]', '600'); await p.fill('.modal [name="desc"]', 'Mercado Livre fone');
  await p.selectOption('.modal [name="src"]', {index: 1}); await p.selectOption('.modal [name="parc"]', '3'); await p.click('.modal button.primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => S.d.txs.filter(t => t.parc && t.parc.t === 3).length === 3), 'lançamento 3x cria 3 parcelas');
  await p.click('.toast [data-act="undo"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => S.d.txs.length === 5), 'desfazer funciona');
  // acerto
  ok(await p.evaluate(() => { const s = settlement(S.d); return s.devedor === 'u2' && s.valor > 0; }), 'acerto: Ana deve para Matheus (mercado dividido)');
  // economia e todas as telas
  for (const pg of ['inicio', 'projecao', 'lancamentos', 'faturas', 'cartoes', 'fixas', 'orcamento', 'dividas', 'metas', 'casal', 'economia', 'historico', 'config']) { await p.evaluate(g => go(g), pg); ok(!(await p.textContent('main')).includes('Algo deu errado'), 'tela ' + pg); }
  // login dela com senha provisória
  await p.evaluate(() => lock()); await p.click('[data-act="who"][data-v="u2"]'); await p.fill('#pw', 'provisoria1'); await p.click('form[data-form="login"] button');
  await p.waitForSelector('#np1'); await p.fill('#np1', 'anaSenha2026'); await p.fill('#np2', 'anaSenha2026'); await p.click('#nok'); await p.waitForTimeout(1500);
  await p.evaluate(() => lock()); await p.click('[data-act="who"][data-v="u2"]'); await p.fill('#pw', 'provisoria1'); await p.click('form[data-form="login"] button'); await p.waitForTimeout(1200);
  ok((await p.textContent('#err')).includes('incorreta'), 'senha provisória deixa de valer');
  await p.fill('#pw', 'anaSenha2026'); await p.click('form[data-form="login"] button'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => S.me === 'u2' && S.d.txs.length === 5), 'Ana entra com a senha dela e vê os mesmos dados');
  // sincronização entre abas
  const p2 = await ctx.newPage(); await p2.goto(url); await p2.click('[data-act="who"][data-v="u1"]'); await p2.fill('#pw', 'senhaForte123'); await p2.click('form[data-form="login"] button'); await p2.waitForTimeout(1500);
  await p2.evaluate(() => commit('Teste de sincronização', d => d.metas.push({id: 'zz', nome: 'Sync', alvo: 100, guardado: 0}))); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => S.d.metas.some(m => m.nome === 'Sync')), 'mudança do Matheus aparece na tela da Ana');
  // recuperação
  await p.evaluate(() => lock()); await p.click('[data-act="recover"]'); await p.fill('#rc', code.toLowerCase()); await p.selectOption('#rw', 'u1'); await p.fill('#rp', 'novaSenha999'); await p.click('#rok'); await p.waitForTimeout(1500);
  await p.click('[data-act="who"][data-v="u1"]'); await p.fill('#pw', 'novaSenha999'); await p.click('form[data-form="login"] button'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => S.me === 'u1'), 'código de recuperação redefine a senha');
  ok(!errs.length, 'sem erros no console ' + errs.join(' | '));
  await b.close();
})();
