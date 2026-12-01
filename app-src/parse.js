/* ============================================================
   Leitura de extratos e faturas: OFX, CSV e PDF
   ============================================================ */
const CAT_RULES = [
  ["Salário e rendas", /salario|proventos|folha de pag|remuneracao|pro labore|\bpagamento salario/],
  ["Pagamento de cartão", /pagamento (de )?fatura|pagto fatura|pag fatura|fatura cartao|pagamento cartao|pgto cartao|pagamento recebido|pagamento efetuado|pagto debito automatico/],
  ["Moradia", /aluguel|condominio|iptu|imobiliaria|quintoandar/],
  ["Contas da casa", /\bluz\b|energia|enel|cemig|copel|\blight\b|sabesp|\bagua\b|saneamento|\bgas\b|comgas|internet|\bvivo\b|\bclaro\b|\btim\b|oi fibra|net servicos/],
  ["Supermercado", /supermerc|\bmercado(?! ?livre| ?pago)|atacad|assai|carrefour|\bextra\b|pao de acucar|hortifruti|sacolao|atacadao|sams club|dia brasil/],
  ["Restaurantes e delivery", /ifood|rappi|restaurante|lanchonete|burger|pizza|padaria|\bcafe\b|cafeteria|mcdonald|outback|\bbar\b|sushi|aiqfome|ze delivery|habibs|subway|starbucks/],
  ["Transporte", /\buber\b|99 ?app|99pop|99 tecnologia|posto|combustivel|shell|ipiranga|petrobras|estacionamento|sem parar|veloe|conectcar|metro|onibus|\bbilhete unico\b/],
  ["Saúde", /farmacia|drogaria|droga|\braia\b|pague menos|panvel|hospital|clinica|laboratorio|unimed|\bamil\b|hapvida|sulamerica|dentista|medico|smart ?fit|academia|bluefit/],
  ["Assinaturas", /netflix|spotify|amazon prime|prime video|disney|hbo|\bmax\b|youtube|apple\.com|google one|google storage|globoplay|deezer|chatgpt|openai|icloud|paramount|crunchyroll|microsoft|xbox game pass|playstation plus/],
  ["Educação", /escola|faculdade|curso|udemy|alura|livraria|universidade|colegio|duolingo/],
  ["Compras", /shopee|mercado ?livre|mercadolivre|magalu|magazine|amazon|americanas|aliexpress|shein|renner|riachuelo|\bzara\b|c&a|centauro|netshoes|casas bahia|kabum/],
  ["Lazer", /cinema|ingresso|sympla|\bshow\b|steam|viagem|hotel|airbnb|booking|latam|gol linhas|azul linhas|decolar|parque/],
  ["Beleza e cuidados", /salao|barbearia|cabeleireiro|manicure|boticario|natura|sephora|estetica/],
  ["Pets", /petz|cobasi|pet ?shop|veterinari/],
  ["Tarifas e juros", /tarifa|juros|\biof\b|anuidade|encargo|multa|cesta de servicos|\bmora\b|rotativo|tar pacote|taxa de manutencao/],
  ["Empréstimos", /emprestimo|financiamento|consignado|parcela credito pessoal/],
  ["Investimentos", /aplicacao|resgate|\bcdb\b|tesouro|invest|poupanca|caixinha|cofrinho/],
  ["Transferências", /\bpix\b|\bted\b|\bdoc\b|transferencia|transf/],
];
const CATS = [...CAT_RULES.map(r => r[0]), "Outros"];
const NOT_SPENDING = new Set(["Pagamento de cartão", "Investimentos"]);
const CAT_COLOR = Object.fromEntries(CATS.map((c, i) => [c, ["#5EEAD4", "#94A3B8", "#A78BFA", "#7DD3FC", "#86EFAC", "#FDBA74", "#FDE68A", "#F9A8D4", "#C4B5FD", "#67E8F9", "#FCA5A5", "#F0ABFC", "#FBCFE8", "#D9F99D", "#FB7185", "#FCD34D", "#99F6E4", "#CBD5E1", "#A5B4FC"][i % 19]]));
// necessidades x desejos (regra 50/30/20)
const NEEDS = new Set(["Moradia", "Contas da casa", "Supermercado", "Transporte", "Saúde", "Educação", "Empréstimos", "Tarifas e juros", "Pets"]);
// categorias que tendem a ser do casal (divididas)
const SHARED_CATS = new Set(["Moradia", "Contas da casa", "Supermercado", "Pets"]);
const VAR_CATS = new Set(["Supermercado", "Restaurantes e delivery", "Transporte", "Compras", "Lazer", "Saúde", "Beleza e cuidados", "Pets", "Outros"]);

const merchantKey = desc => norm(desc).replace(/\b\d{1,2}\s*\/\s*\d{1,2}\b/g, " ").replace(/parc(ela)?\.?/g, " ").replace(/[^a-z ]+/g, " ")
  .replace(/\b(pix|enviado|recebido|compra|debito|credito|pag|pagto|pagamento|transferencia|cartao|no|na|de|do|da|em)\b/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(w => w.length > 1).slice(0, 3).join(" ");
const prettyName = s => { const k = norm(s).replace(/\b\d{1,2}\s*\/\s*\d{1,2}\b/g, " ").replace(/[^a-z0-9 &]+/g, " ").replace(/\b(pix|enviado|compra|debito|pag|pagto|pagamento|parc|parcela)\b/g, " ").replace(/\s+/g, " ").trim(); return (k || norm(s)).replace(/\b\w/g, c => c.toUpperCase()).slice(0, 42); };
function categorize(desc, v, regras = {}) {
  const mk = merchantKey(desc); if (mk && regras[mk]) return regras[mk];
  const d = norm(desc);
  for (const [c, rx] of CAT_RULES) { if (rx.test(d)) { if (c === "Salário e rendas" && v < 0) continue; if (c === "Pagamento de cartão" && /pagamento recebido/.test(d) && v < 0) continue; return c; } }
  return v > 0 ? "Outras entradas" : "Outros";
}
if (!CATS.includes("Outras entradas")) CATS.push("Outras entradas");
CAT_COLOR["Outras entradas"] = "#86EFAC";

function parseNum(s) {
  if (s === null || s === undefined) return null;
  if (typeof s === "number") return s;
  let t = String(s).trim().replace(/R\$/gi, "").replace(/ /g, "").replace(/\s/g, ""), neg = false;
  if (/[Dd-]$/.test(t)) { neg = true; t = t.slice(0, -1); } else if (/[Cc+]$/.test(t)) t = t.slice(0, -1);
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (t.startsWith("-")) { neg = !neg; t = t.slice(1); } else if (t.startsWith("+")) t = t.slice(1);
  if (!/^[\d.,]+$/.test(t)) return null;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, "");
  const v = parseFloat(t); if (!Number.isFinite(v)) return null; return neg ? -v : v;
}
function parseDate(s, year) {
  s = String(s || "").trim(); let m;
  const ok = (y, mo, d) => +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31 ? `${y}-${pad(+mo)}-${pad(+d)}` : null;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return ok(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})/))) return ok(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) return ok(m[3].length === 2 ? "20" + m[3] : m[3], m[2], m[1]);
  const mon = s.match(/^(\d{1,2})\s*(?:de\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?:\s*(?:de\s*)?(\d{2,4}))?/i);
  if (mon && (mon[3] || year)) return ok(mon[3] ? (mon[3].length === 2 ? "20" + mon[3] : mon[3]) : year, MC.indexOf(mon[2].toLowerCase()) + 1, mon[1]);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})$/)) && year) return ok(year, m[2], m[1]);
  return null;
}
/* Parcela: "LOJA X 03/10", "LOJA X PARC 3/10", "LOJA X - Parcela 3 de 10" */
const PARC_RX = /(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b\s*$/i;
const PARC_RX2 = /parc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i;
function detectParcela(desc) {
  const s = String(desc || "").trim(), m = s.match(PARC_RX2) || s.match(PARC_RX);
  if (!m) return null; const n = +m[1], t = +m[2];
  if (t < 2 || t > 48 || n < 1 || n > t) return null;
  return {n, t};
}
function decodeBytes(buf) {
  try { return new TextDecoder("utf-8", {fatal: true}).decode(buf).replace(/^﻿/, ""); }
  catch { return new TextDecoder("windows-1252").decode(buf); }
}
/* linha bruta → {data, desc, valor, ext} ; valor negativo = saída */
function parseOFX(text) {
  const out = [];
  for (let b of text.split(/<STMTTRN>/i).slice(1)) {
    b = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
    const tag = n => { const m = b.match(new RegExp(`<${n}>([^<\\r\\n]*)`, "i")); return m ? m[1].trim() : ""; };
    const data = parseDate(tag("DTPOSTED")), valor = parseNum(tag("TRNAMT"));
    if (!data || valor === null) continue;
    out.push({data, desc: [tag("NAME"), tag("MEMO")].filter(Boolean).join(" ") || tag("TRNTYPE"), valor, ext: tag("FITID")});
  }
  const bal = text.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)/i);
  out.saldo = bal ? parseNum(bal[1]) : null;
  return out;
}
function csvRows(text, delim) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const COLS = {
  data: ["data", "date", "dt", "data lancamento", "data do lancamento", "data movimento", "data da compra"],
  desc: ["descricao", "description", "title", "titulo", "historico", "lancamento", "estabelecimento", "detalhe", "memo", "identificacao", "nome"],
  valor: ["valor", "amount", "value", "valor (r$)", "valor r$", "quantia", "valor em r$"],
  parc: ["parcela", "parcelas", "installment"],
};
function findCol(h, opts) { const nh = h.map(norm); for (const o of opts) { const i = nh.indexOf(o); if (i >= 0) return i; } for (const o of opts) { const i = nh.findIndex(x => x.includes(o)); if (i >= 0) return i; } return -1; }
function parseCSV(text, isCard) {
  const first = text.split(/\r?\n/).slice(0, 20).join("\n");
  const delim = [";", ",", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = csvRows(text, delim); let hi = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) if (findCol(rows[i], COLS.data) >= 0 && findCol(rows[i], COLS.valor) >= 0) { hi = i; break; }
  if (hi < 0) throw new Error("Não encontrei as colunas de data e valor neste CSV.");
  const h = rows[hi], cd = findCol(h, COLS.data), cv = findCol(h, COLS.valor), cs = findCol(h, COLS.desc), cp = findCol(h, COLS.parc), out = [];
  for (const r of rows.slice(hi + 1)) {
    const data = parseDate(r[cd]); let valor = parseNum(r[cv]); if (!data || valor === null) continue;
    let desc = cs >= 0 ? r[cs] : ""; if (cp >= 0 && r[cp] && /\d+\s*\/\s*\d+/.test(r[cp])) desc += " " + r[cp].trim();
    if (isCard) valor = -valor; // fatura: compra vem positiva
    out.push({data, desc, valor});
  }
  return out;
}
const CREDIT_HINT = /salario|recebid|credito|deposito|estorno|rendimento|devolucao|resgate|proventos|reembolso|pagamento recebido|pagamento efetuado/;
const PDF_LINE = /^(\d{2}\/\d{2}(?:\/\d{2,4})?|\d{1,2}\s+(?:de\s+)?(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?)\s+(.+?)\s+([-+]?\s?(?:R\$)?\s?[-+]?\d{1,3}(?:\.\d{3})*,\d{2}\s?[-+DCdc]?)(?:\s+[-+]?(?:R\$)?\s?\d{1,3}(?:\.\d{3})*,\d{2}\s?[DCdc-]?)?\s*$/i;
function parsePdfText(text, ano, isCard) {
  const out = [];
  for (let line of text.split(/\n/)) {
    line = line.trim(); const m = line.match(PDF_LINE); if (!m) continue;
    const data = parseDate(m[1], ano); let valor = parseNum(m[3]); if (!data || valor === null) continue;
    const desc = m[2]; if (/^(saldo|total|sdo|subtotal|limite)/.test(norm(desc))) continue;
    const explicit = /[-+DCdc]\s*$|^\s*[-+]/.test(m[3].trim());
    if (isCard) valor = CREDIT_HINT.test(norm(desc)) || (explicit && valor < 0) ? Math.abs(valor) : -Math.abs(valor);
    else if (!explicit) valor = CREDIT_HINT.test(norm(desc)) ? Math.abs(valor) : -Math.abs(valor);
    out.push({data, desc, valor});
  }
  return out;
}
let pdfjsReady = null;
function loadPdfJs() {
  if (pdfjsReady) return pdfjsReady;
  pdfjsReady = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; res(window.pdfjsLib); };
    s.onerror = () => { pdfjsReady = null; rej(new Error("Para ler PDF é preciso internet (carrega o leitor de PDF). Se puder, use OFX ou CSV.")); };
    document.head.appendChild(s);
  });
  return pdfjsReady;
}
async function pdfToText(buf, password) {
  const lib = await loadPdfJs();
  let pdf;
  try { pdf = await lib.getDocument({data: buf, isEvalSupported: false, password}).promise; }
  catch (e) { if (e && e.name === "PasswordException") throw Object.assign(new Error("Este PDF tem senha (muitos bancos usam parte do CPF). Digite a senha do arquivo para ler."), {needPassword: true}); throw e; }
  const lines = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i), tc = await page.getTextContent(), byY = new Map();
    for (const it of tc.items) { const y = Math.round(it.transform[5]); const k = [...byY.keys()].find(k => Math.abs(k - y) <= 2) ?? y; if (!byY.has(k)) byY.set(k, []); byY.get(k).push(it); }
    for (const y of [...byY.keys()].sort((a, b) => b - a)) lines.push(byY.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map(t => t.str).join(" ").replace(/\s+/g, " "));
  }
  return lines.join("\n");
}
async function readFile(file, {isCard, ano, pdfPassword} = {}) {
  const buf = await file.arrayBuffer(), name = file.name.toLowerCase();
  const head = decodeBytes(buf.slice(0, 4000)).toUpperCase();
  let r, text;
  if (/\.(ofx|qfx)$/.test(name) || head.includes("<OFX>")) { text = decodeBytes(buf); r = parseOFX(text); }
  else if (/\.(csv|txt)$/.test(name)) { text = decodeBytes(buf); r = parseCSV(text, isCard); }
  else if (name.endsWith(".pdf")) { text = await pdfToText(buf, pdfPassword); r = parsePdfText(text, ano, isCard); }
  if (r) { r.banco = detectBank(file.name, text); return r; }
  throw new Error("Formato não suportado. Use OFX, CSV ou PDF.");
}
/* qual banco é o arquivo (pelo código do banco no OFX, pelo nome do arquivo ou pelo texto) */
const BANKS = [["001", "Banco do Brasil", /banco do brasil|bancodobrasil|^bb[ _-]/], ["033", "Santander", /santander/], ["104", "Caixa", /caixa|\bcef\b/], ["237", "Bradesco", /bradesco/],
  ["341", "Itaú", /itau/], ["260", "Nubank", /nubank|nu pagamentos/], ["077", "Inter", /\binter\b|bancointer/], ["336", "C6 Bank", /\bc6\b/], ["380", "PicPay", /picpay/],
  ["323", "Mercado Pago", /mercado ?pago/], ["290", "PagBank", /pagbank|pagseguro/], ["212", "Banco Original", /banco original/], ["208", "BTG", /\bbtg\b/], ["756", "Sicoob", /sicoob/],
  ["748", "Sicredi", /sicredi/], ["422", "Safra", /safra/], ["735", "Neon", /\bneon\b/], ["197", "Stone", /\bstone\b/], ["403", "Cora", /\bcora\b/], ["623", "Banco Pan", /banco pan/], ["655", "Banco BV", /banco bv|votorantim/]];
function detectBank(name, text) {
  const ofx = String(text || "").match(/<BANKID>\s*0*(\d{1,3})/i), org = String(text || "").match(/<ORG>([^<\r\n]+)/i);
  if (ofx) { const b = BANKS.find(x => +x[0] === +ofx[1]); if (b) return b[1]; }
  const hay = norm((org ? org[1] : "") + " " + name + " " + String(text || "").slice(0, 400));
  const b = BANKS.find(x => x[2].test(hay)); return b ? b[1] : "";
}
/* chave para achar duplicados entre importações */
const txKey = t => `${t.data}|${round2(t.valor).toFixed(2)}|${merchantKey(t.desc)}|${t.parc ? t.parc.n + "/" + t.parc.t : ""}`;
