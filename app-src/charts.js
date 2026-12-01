/* ============================================================
   Gráficos em SVG (sem bibliotecas)
   ============================================================ */
const isPhone = () => window.innerWidth < 640;
const chartW = () => isPhone() ? 380 : 660;
const legendHtml = items => `<div class="legend">${items.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join("")}</div>`;
const chartWrap = (svg, legend = "") => `<div class="chart">${svg}<div class="tip"></div></div>${legend}`;
const grid = (W, pl, y, max, min = 0) => { let g = ""; for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4, yy = y(v); g += `<line x1="${pl}" x2="${W}" y1="${yy}" y2="${yy}" stroke="rgba(255,255,255,.06)"/><text x="${pl - 8}" y="${yy + 4}" text-anchor="end">${kfmt(v)}</text>`; } return g; };
function groupedBars(labels, series, opts = {}) {
  const W = chartW(), H = opts.h || 250, pl = 46, pb = 26, pt = 10, n = labels.length;
  const max = Math.max(1, ...series.flatMap(s => s.values)) * 1.1, y = v => pt + (H - pt - pb) * (1 - v / max), gw = (W - pl) / n, bw = Math.min(22, gw * .72 / series.length);
  let g = grid(W, pl, y, max);
  labels.forEach((l, i) => {
    const cx = pl + gw * i + gw / 2;
    series.forEach((s, k) => { const v = s.values[i] || 0, x = cx - (bw * series.length + 3 * (series.length - 1)) / 2 + k * (bw + 3), top = y(v); g += `<rect x="${x}" y="${top}" width="${bw}" height="${Math.max(0, H - pb - top)}" rx="5" fill="${s.color}"/>`; });
    g += `<rect x="${cx - gw / 2}" y="${pt}" width="${gw}" height="${H - pt - pb}" fill="transparent" data-tip="${esc(l + series.map(s => ` · ${s.name}: ${brl(s.values[i] || 0)}`).join(""))}"/>`;
    if (!(W < 500 && n > 6 && i % 2)) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`;
  });
  return chartWrap(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${g}</svg>`, legendHtml(series.map(s => [s.name, s.color])));
}
function stackedBars(labels, series, line, opts = {}) {
  const W = chartW(), H = opts.h || 260, pl = 46, pb = 26, pt = 10, n = labels.length;
  const tots = labels.map((_, i) => sum(series, s => Math.max(0, s.values[i] || 0)));
  const max = Math.max(1, ...tots, ...(line ? line.values : [])) * 1.08, y = v => pt + (H - pt - pb) * (1 - v / max), gw = (W - pl) / n, bw = Math.min(34, gw * .6);
  let g = grid(W, pl, y, max);
  labels.forEach((l, i) => {
    const cx = pl + gw * i + gw / 2; let acc = 0; const segs = series.filter(s => s.values[i] > 0), last = segs[segs.length - 1];
    segs.forEach(s => { const v = s.values[i], top = y(acc + v), h = y(acc) - top; acc += v; g += `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${Math.max(h - 1.5, .5)}" rx="${s === last ? 6 : 1.5}" fill="${s.color}"/>`; });
    const tip = `${l} · total ${brl(tots[i])}` + segs.map(s => ` · ${s.name}: ${brl(s.values[i])}`).join("") + (line ? ` · ${line.name}: ${brl(line.values[i])}` : "");
    g += `<rect x="${cx - gw / 2}" y="${pt}" width="${gw}" height="${H - pt - pb}" fill="transparent" data-tip="${esc(tip)}"/>`;
    if (!(W < 500 && n > 6 && i % 2)) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`;
  });
  if (line) g += `<polyline points="${line.values.map((v, i) => `${pl + gw * i + gw / 2},${y(v)}`).join(" ")}" fill="none" stroke="${line.color}" stroke-width="2.2" stroke-dasharray="6 4" pointer-events="none"/>`;
  return chartWrap(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${g}</svg>`, legendHtml([...series.map(s => [s.name, s.color]), ...(line ? [[line.name, line.color]] : [])]));
}
function lines(labels, series, opts = {}) {
  const W = chartW(), H = opts.h || 250, pl = 50, pb = 26, pt = 14, n = labels.length, all = series.flatMap(s => s.values);
  const mx = Math.max(1, ...all) * 1.08, mn = Math.min(0, ...all) * 1.08, x = i => pl + (W - pl - 12) * (i / Math.max(n - 1, 1)), y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn || 1));
  let g = grid(W, pl, y, mx, mn);
  if (mn < 0) g += `<line x1="${pl}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="rgba(251,113,133,.6)" stroke-dasharray="3 3"/>`;
  const step = Math.max(1, Math.ceil(n / (W < 500 ? 5 : 9)));
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === n - 1 && n > 1 ? "end" : i === 0 ? "start" : "middle"}">${esc(l)}</text>`; });
  series.forEach((s, si) => {
    const p = s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
    if (s.area) g += `<defs><linearGradient id="ga${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".3"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs><path d="${p} L${x(s.values.length - 1)},${y(Math.max(0, mn))} L${x(0)},${y(Math.max(0, mn))} Z" fill="url(#ga${si})"/>`;
    g += `<path d="${p}" fill="none" stroke="${s.color}" stroke-width="2.4" ${s.dash ? 'stroke-dasharray="6 4"' : ""} stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  labels.forEach((l, i) => { g += `<rect x="${x(i) - (W - pl) / n / 2}" y="${pt}" width="${(W - pl) / n}" height="${H - pt - pb}" fill="transparent" data-tip="${esc(l + series.map(s => s.values[i] !== undefined ? ` · ${s.name}: ${brl(s.values[i])}` : "").join(""))}"/>`; });
  return chartWrap(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${g}</svg>`, series.length > 1 ? legendHtml(series.map(s => [s.name, s.color])) : "");
}
function donut(parts, top, val, colorOf) {
  parts = parts.filter(p => p[1] > 0); const tot = sum(parts, p => p[1]) || 1, R = 80, r = 58, C = 100; let a0 = -Math.PI / 2, g = "";
  const col = (n, i) => colorOf ? colorOf(n, i) : SERIES[i % 8];
  parts.forEach(([n, v], i) => {
    const gap = parts.length > 1 ? .025 : 0, a1 = a0 + 2 * Math.PI * v / tot - gap, large = a1 - a0 > Math.PI ? 1 : 0, P = (a, rad) => `${C + rad * Math.cos(a)},${C + rad * Math.sin(a)}`;
    const dd = parts.length === 1 ? `M ${C} ${C - R} A ${R} ${R} 0 1 1 ${C - .01} ${C - R} L ${C - .01} ${C - r} A ${r} ${r} 0 1 0 ${C} ${C - r} Z` : `M ${P(a0, R)} A ${R} ${R} 0 ${large} 1 ${P(a1, R)} L ${P(a1, r)} A ${r} ${r} 0 ${large} 0 ${P(a0, r)} Z`;
    g += `<path d="${dd}" fill="${col(n, i)}" data-tip="${esc(n)}: ${esc(brl(v))} · ${pct(v / tot)}"/>`; a0 = a1 + gap;
  });
  g += `<text x="100" y="94" text-anchor="middle">${esc(top)}</text><text x="100" y="116" text-anchor="middle" style="fill:var(--text);font-size:16px;font-weight:780">${esc(val)}</text>`;
  const leg = parts.slice(0, 8).map(([n, v], i) => `<div class="row" style="padding:6px 0"><div class="left"><i style="width:10px;height:10px;border-radius:3px;background:${col(n, i)};flex:none"></i><span class="small ell">${esc(n)}</span></div><span class="small nowrap"><b>${esc(brl0(v))}</b> <span class="muted">${pct(v / tot)}</span></span></div>`).join("");
  return `<div class="donut"><div class="chart"><svg viewBox="0 0 200 200" width="100%">${g}</svg><div class="tip"></div></div><div>${leg}</div></div>`;
}
function ring(score, label) {
  const R = 54, Cc = 2 * Math.PI * R, col = score >= 80 ? "#5EEAD4" : score >= 60 ? "#A78BFA" : score >= 40 ? "#FCD34D" : "#FB7185";
  return `<svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Nota ${score}"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}"/><stop offset="1" stop-color="#A78BFA"/></linearGradient></defs>
    <circle cx="70" cy="70" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/>
    <circle cx="70" cy="70" r="${R}" fill="none" stroke="url(#rg)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(Cc * score / 100).toFixed(1)} ${Cc.toFixed(1)}" transform="rotate(-90 70 70)"/>
    <text x="70" y="72" text-anchor="middle" style="fill:var(--text);font-size:34px;font-weight:820">${score}</text><text x="70" y="94" text-anchor="middle" style="fill:${col};font-size:12px;font-weight:700">${esc(label)}</text></svg>`;
}
function calendar(items, ym = curYM()) {
  const [y, m] = ym.split("-").map(Number), first = new Date(y, m - 1, 1).getDay(), dim = daysIn(ym), isCur = ym === curYM(), tday = +todayISO().slice(8, 10);
  let h = `<div class="chart"><div class="cal">` + ["D", "S", "T", "Q", "Q", "S", "S"].map(w => `<div class="cal-h">${w}</div>`).join("") + `<div></div>`.repeat(first);
  for (let day = 1; day <= dim; day++) {
    const its = items.filter(i => i.dia === day), tot = sum(its, i => i.valor);
    const cls = !its.length ? "" : its.every(i => i.pago) ? "paid" : its.some(i => i.late) ? "late" : "due";
    h += `<div class="cal-d ${cls} ${isCur && day === tday ? "today" : ""}" ${its.length ? `data-tip="${esc(`Dia ${day}: ` + its.map(i => `${i.nome} ${brl(i.valor)}${i.pago ? " (pago)" : ""}`).join(" · "))}"` : ""}><span>${day}</span>${its.length ? `<b>${esc(brlShort(tot))}</b>` : ""}</div>`;
  }
  return h + `</div><div class="tip"></div></div>` + legendHtml([["Pago", "#5EEAD4"], ["A vencer", "#A78BFA"], ["Atrasado", "#FB7185"], ["Hoje", "#FDBA74"]]);
}
const spark = (vals, color = "#5EEAD4") => { if (vals.length < 2) return ""; const W = 120, H = 34, mx = Math.max(...vals, 1), mn = Math.min(...vals, 0); const p = vals.map((v, i) => `${i ? "L" : "M"}${(W * i / (vals.length - 1)).toFixed(1)},${(H - 3 - (H - 6) * (v - mn) / (mx - mn || 1)).toFixed(1)}`).join(" "); return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path d="${p}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
function showTip(e) {
  const t = e.target.closest?.("[data-tip]"); $$(".tip").forEach(x => x.style.display = "none");
  if (!t) return; const wrap = t.closest(".chart"); if (!wrap) return; const tip = wrap.querySelector(".tip"), r = wrap.getBoundingClientRect();
  tip.textContent = t.dataset.tip; tip.style.display = "block";
  tip.style.left = Math.max(0, Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth)) + "px"; tip.style.top = Math.max(-8, e.clientY - r.top - tip.offsetHeight - 12) + "px";
}
