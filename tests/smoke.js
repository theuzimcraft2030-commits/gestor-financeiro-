const {chromium} = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const sizes = process.argv[2] === 'all' ? [[1366, 860], [820, 1180], [390, 844]] : [[1366, 860]];
  for (const [w, h] of sizes) {
    const p = await b.newPage({viewport: {width: w, height: h}});
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await p.goto('file://' + path.resolve(__dirname, '../dist/gestor-casal.html'));
    await p.click('[data-act="demo"]');
    const pages = await p.$$eval('aside nav a[data-go]', as => as.map(a => a.dataset.go));
    for (const pg of pages) {
      await p.evaluate(g => go(g), pg);
      await p.waitForTimeout(80);
      const bad = await p.$eval('main', m => m.innerText.includes('Algo deu errado') ? m.innerText.slice(0, 300) : '');
      if (bad) errs.push(pg + ': ' + bad);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (ov > 1) errs.push(`${pg}: overflow ${ov}px @${w}`);
      if (process.argv[3]) await p.screenshot({path: `/tmp/claude-0/shots/${w}-${pg}.png`, fullPage: true});
    }
    for (const v of ['u1', 'u2']) for (const pg of ['inicio', 'economia', 'projecao', 'orcamento']) { await p.evaluate(([g, v]) => { S.view = v; go(g); }, [pg, v]); const bad = await p.$eval('main', m => m.innerText.includes('Algo deu errado') ? m.innerText.slice(0, 300) : ''); if (bad) errs.push(v + ' ' + pg + ': ' + bad); }
    console.log(w, errs.length ? errs.join('\n') : 'OK');
  }
  await b.close();
})();
