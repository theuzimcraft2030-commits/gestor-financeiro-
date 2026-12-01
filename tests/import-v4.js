const {chromium} = require('playwright'); const fs = require('fs');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const l = await b.newPage();
  await l.goto('file:///home/user/gestor_casal/dist/gestor-casal.html');
  const v4 = await l.evaluate(async () => { const d = demoData(); const r = await Vault.create([{id: 'u1', pw: 'testeLocal1'}, {id: 'u2', pw: 'outra123'}], d); r.vault.slots.u1.nome = 'Matheus'; r.vault.slots.u2.nome = 'Ana'; return JSON.stringify(r.vault); });
  fs.writeFileSync('/tmp/claude-0/teste.gfcasal', v4);
  const p = await b.newPage(); await p.goto('http://127.0.0.1:8788'); await p.waitForSelector('[data-chg="c-import"]', {state: 'attached'});
  await p.setInputFiles('[data-chg="c-import"]', '/tmp/claude-0/teste.gfcasal'); await p.waitForSelector('#ip'); await p.fill('#ip', 'testeLocal1'); await p.click('#iok'); await p.waitForTimeout(3000);
  ok((await p.textContent('main, .login')).includes('Dados do HTML de teste prontos'), 'abriu o arquivo do HTML de teste');
  await p.fill('#p1', 'senhaForte123'); await p.fill('#p2', 'senhaForte123'); await p.fill('#p3', 'provisoria1'); await p.click('form[data-form="c-create"] button'); await p.waitForSelector('#rcode', {timeout: 20000});
  ok(await p.evaluate(() => S.d.txs.length > 100 && S.d.cartoes.length === 2), 'cofre na nuvem criado com os dados do teste: ' + await p.evaluate(() => S.d.txs.length) + ' lançamentos');
  await b.close();
})();
