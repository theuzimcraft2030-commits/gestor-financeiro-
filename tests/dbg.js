const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+require('path').resolve(__dirname,'../dist/gestor-casal.html'));await p.click('[data-act="demo"]');
console.log(await p.evaluate(()=>JSON.stringify(recurring(S.d,'casal').map(r=>[r.nome,r.cat,r.valor,r.meses]))));
console.log(await p.evaluate(()=>JSON.stringify(S.d.txs.filter(t=>/spotify/i.test(t.desc)).map(t=>[t.data,t.valor,t.cat]))));await b.close();})();
