const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8788';
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const mk = async () => { const ctx = await b.newContext({viewport: {width: 1280, height: 860}}); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/401|429|409|Failed to load resource/.test(m.text())) p.errs.push(m.text()); }); return p; };
  const m = await mk(), a = await mk();
  // ---------- Matheus cria o cofre ----------
  await m.goto(BASE); await m.waitForSelector('form[data-form="c-create"]');
  await m.fill('#n1', 'Matheus'); await m.fill('#n2', 'Ana'); await m.fill('#p1', 'senhaForte123'); await m.fill('#p2', 'senhaForte123'); await m.fill('#p3', 'provisoria1');
  await m.click('form[data-form="c-create"] button'); await m.waitForSelector('#rcode', {timeout: 20000}); const code = await m.textContent('#rcode'); await m.click('.modal [data-act="close-modal"]');
  ok(/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/.test(code), 'cofre criado na nuvem e código de recuperação mostrado');
  const hello = await (await fetch(BASE + '/api/hello')).json(); ok(hello.exists && hello.users.length === 2 && hello.users[1].temp, 'servidor tem 2 usuários, Ana com senha provisória');
  ok((await (await fetch(BASE + '/api/setup', {method: 'POST', body: '{}', headers: {'content-type': 'application/json'}})).status) === 409, 'ninguém consegue criar outro cofre por cima');
  ok((await fetch(BASE + '/api/vault')).status === 401, 'cofre não abre sem sessão');
  // ---------- Ana entra no outro aparelho ----------
  await a.goto(BASE); await a.waitForSelector('[data-act="who"][data-v="u2"]'); await a.click('[data-act="who"][data-v="u2"]'); await a.fill('#pw', 'provisoria1'); await a.click('form[data-form="c-login"] button');
  await a.waitForSelector('#np1', {timeout: 20000}); await a.fill('#np1', 'anaSenha2026'); await a.fill('#np2', 'anaSenha2026'); await a.click('#nok'); await wait(2500);
  const h2 = await (await fetch(BASE + '/api/hello')).json(); ok(!h2.users[1].temp, 'Ana trocou a senha provisória pela dela');
  // ---------- sincronização ao vivo ----------
  await m.evaluate(() => commit('Lançou "Mercado Assaí"', d => d.txs.push({id: 'm1', data: todayISO(), desc: 'Mercado Assaí', valor: -250, cat: 'Supermercado', dono: 'u1'})));
  await wait(7000); ok(await a.evaluate(() => S.d.txs.some(t => t.id === 'm1')), 'lançamento do Matheus aparece no aparelho da Ana em poucos segundos');
  // ---------- os dois salvam ao mesmo tempo ----------
  await Promise.all([m.evaluate(() => commit('M: conta luz', d => d.fixas.push({id: 'fm', nome: 'Luz', valor: 180, dia: 15, resp: 'casal'}))), a.evaluate(() => commit('A: conta internet', d => d.fixas.push({id: 'fa', nome: 'Internet', valor: 110, dia: 20, resp: 'casal'})))]);
  await wait(8000);
  const fm = await m.evaluate(() => S.d.fixas.map(f => f.id).sort().join()), fa = await a.evaluate(() => S.d.fixas.map(f => f.id).sort().join());
  ok(fm === 'fa,fm' && fa === 'fa,fm', `salvando ao mesmo tempo, nenhuma mudança se perde (${fm} / ${fa})`);
  // ---------- nada legível no servidor ----------
  const tok = await m.evaluate(() => C.token); const bk = await (await fetch(BASE + '/api/backup', {headers: {authorization: 'Bearer ' + tok}})).text();
  ok(!/Assa|Mercado|Luz|Internet|Supermercado/.test(bk), 'servidor só guarda dados criptografados');
  // ---------- tentativas erradas ----------
  const p3 = await mk(); await p3.goto(BASE); await p3.waitForSelector('#pw');
  for (let i = 0; i < 5; i++) { await p3.fill('#pw', 'errada' + i); await p3.click('form[data-form="c-login"] button'); await wait(1600); }
  await p3.fill('#pw', 'senhaForte123'); await p3.click('form[data-form="c-login"] button'); await wait(1800);
  ok((await p3.textContent('#err')).includes('Muitas tentativas'), 'depois de 5 senhas erradas o login trava por 15 minutos (mesmo com a senha certa)');
  // ---------- recuperação (Ana) ----------
  const p4 = await mk(); await p4.goto(BASE); await p4.waitForSelector('[data-act="recover"]'); await p4.click('[data-act="recover"]');
  await p4.fill('#rc', code); await p4.selectOption('#rw', 'u2'); await p4.fill('#rp', 'anaNova777'); await p4.click('#rok'); await wait(4000);
  await p4.click('[data-act="who"][data-v="u2"]'); await p4.fill('#pw', 'anaNova777'); await p4.click('form[data-form="c-login"] button'); await wait(4000);
  ok(await p4.evaluate(() => S.me === 'u2' && S.d.txs.some(t => t.id === 'm1')), 'código de recuperação cria senha nova e os dados continuam lá');
  // ---------- Google Drive (Google simulado) ----------
  const up = []; await m.route('https://accounts.google.com/gsi/client', r => r.fulfill({contentType: 'text/javascript', body: 'window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>o.callback({access_token:"tok",expires_in:3600}),50)})}}}'}));
  await m.route('https://www.googleapis.com/**', async r => { const u = r.request().url(), meth = r.request().method();
    if (meth === 'GET' && u.includes('/drive/v3/files?')) return r.fulfill({json: {files: []}});
    if (meth === 'POST' && u.includes('/drive/v3/files?fields=id')) return r.fulfill({json: {id: 'folder1'}});
    if (meth === 'POST' && u.includes('/upload/')) { up.push(r.request().postData()); return r.fulfill({json: {id: 'f' + up.length}}); }
    return r.fulfill({json: {}}); });
  await m.evaluate(() => go('config')); await m.fill('#dcid', '12345-abc.apps.googleusercontent.com'); await m.click('[data-act="drive-cid"]'); await wait(1500);
  await m.click('[data-act="drive"]'); await wait(4000);
  ok(up.length === 2 && up.every(x => x.includes('"ct"') && !/Mercado|Luz/.test(x)), `backup criptografado enviado ao Drive (${up.length} arquivos: principal + do dia)`);
  ok(await m.evaluate(() => (S.d.cfg.driveLast || '').slice(0, 10) === todayISO()), 'registra o backup de hoje (aparece para os dois)');
  ok(await a.evaluate(() => S.d === null), 'sessão antiga da Ana caiu depois da recuperação de senha'); await wait(6500); ok(await p4.evaluate(() => !!S.d.cfg.driveCid), 'Client ID do Drive vale para os dois');
  // ---------- telas ----------
  for (const pg of ['inicio', 'lancamentos', 'importar', 'faturas', 'cartoes', 'fixas', 'orcamento', 'dividas', 'metas', 'gastos', 'casal', 'economia', 'historico', 'config']) { await m.evaluate(g => go(g), pg); ok(!(await m.textContent('main')).includes('Algo deu errado'), 'tela ' + pg); }
  ok(!m.errs.length && !a.errs.length, 'sem erros no console ' + [...m.errs, ...a.errs].join(' | '));
  await b.close();
})();
