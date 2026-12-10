import { RANGES, RANGE_LABEL, filterByRange, formatNumber, formatSigned, formatPercent, formatDateLong, formatDateShort, clamp, round2, TIMES } from './util.js';
import { haptic } from './haptics.js';

let instance = 0;
const ns = 'http://www.w3.org/2000/svg';
const H = 180, TOP = 12, PH = 146, BASE = 158;
function niceStep(v) {
  const power = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 2.5, 5, 10].find(n => n * power >= v)) * power;
}
/** Crea una gráfica de evolución por sesiones. */
export function createStockChart({ range, onRangeChange }) {
  const id = `sc-${++instance}`;
  const html = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; parent?.append(e); return e; };
  const svgEl = (tag, cls, parent, attrs = {}) => { const e = document.createElementNS(ns, tag); if (cls) e.setAttribute('class', cls); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent?.append(e); return e; };
  const attr = (e, a) => Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v));
  const el = html('section', 'stock-chart'); el.dataset.trend = 'up';
  const header = html('header', 'sc-header', el), valueBox = html('div', 'sc-value', header);
  const num = html('span', 'sc-value-num', valueBox), unit = html('span', 'sc-value-unit', valueBox);
  const sub = html('div', 'sc-sub', header), change = html('span', 'sc-change', sub), rangeLabel = html('span', 'sc-range-label', sub), date = html('span', 'sc-date', sub);
  const ranges = html('div', 'sc-ranges', el); attr(ranges, { role: 'tablist', 'aria-label': 'Rango de la gráfica' });
  const thumb = html('span', 'sc-range-thumb', ranges);
  const buttons = RANGES.map(r => { const b = html('button', 'sc-range', ranges); b.type = 'button'; b.dataset.range = r; b.textContent = r; b.setAttribute('role', 'tab'); return b; });
  const plot = html('div', 'sc-plot', el); plot.setAttribute('role', 'img');
  const svg = svgEl('svg', 'sc-svg', plot), defs = svgEl('defs', '', svg);
  const grad = svgEl('linearGradient', '', defs, { id: `${id}-grad`, x1: 0, y1: 0, x2: 0, y2: 1 });
  svgEl('stop', '', grad, { offset: 0, 'stop-color': 'currentColor', 'stop-opacity': '.28' }); svgEl('stop', '', grad, { offset: 1, 'stop-color': 'currentColor', 'stop-opacity': 0 });
  const left = svgEl('rect', '', svgEl('clipPath', '', defs, { id: `${id}-clipL` }));
  const right = svgEl('rect', '', svgEl('clipPath', '', defs, { id: `${id}-clipR` }));
  const grid = svgEl('g', 'sc-grid', svg), dates = svgEl('g', 'sc-dates', svg);
  const area = svgEl('path', 'sc-area', svg, { fill: `url(#${id}-grad)`, 'clip-path': `url(#${id}-clipL)` });
  const dim = svgEl('path', 'sc-line-dim', svg, { 'clip-path': `url(#${id}-clipR)` });
  const line = svgEl('path', 'sc-line', svg, { 'clip-path': `url(#${id}-clipL)` });
  const cursor = svgEl('g', 'sc-cursor', svg), cursorLine = svgEl('line', 'sc-cursor-line', cursor), dot = svgEl('circle', 'sc-cursor-dot', cursor, { r: 5 });
  const empty = html('div', 'sc-empty', plot), emptyTitle = html('p', 'sc-empty-title', empty), emptyMsg = html('p', 'sc-empty-msg', empty);
  let data = { logs: [], today: '2000-01-01' }, points = [], metric, W = 200, PW = 160, y, active = null, selected = -1, lastWidth = -1;
  function controls() { buttons.forEach(b => b.setAttribute('aria-selected', String(b.dataset.range === range))); thumb.style.transform = `translateX(${RANGES.indexOf(range) * 100}%)`; }
  function rest() { if (!points.length || el.dataset.state !== 'ready') return; const first = points[0][metric], last = points.at(-1)[metric], delta = last - first; num.textContent = formatNumber(last); unit.textContent = metric === 'kg' ? 'kg' : 'repes'; change.textContent = formatSigned(delta, unit.textContent) + (first > 0 ? ` (${formatPercent(delta / first)})` : ''); rangeLabel.textContent = RANGE_LABEL[range]; }
  function end() { active = null; selected = -1; el.classList.remove('is-scrubbing'); attr(left, { x: 0, y: 0, width: W, height: H }); rest(); }
  function draw(animate = false) {
    end(); controls(); W = Math.max(200, plot.clientWidth); PW = W - 40; attr(svg, { width: W, height: H, viewBox: `0 0 ${W} ${H}` }); attr(left, { x: 0, y: 0, width: W, height: H }); attr(right, { x: W, y: 0, width: 0, height: H });
    points = filterByRange(data.logs, range, data.today); const total = data.logs.filter(l => l.date <= data.today).length;
    el.dataset.state = total <= 1 ? 'empty-all' : points.length <= 1 ? 'empty-range' : 'ready';
    grid.replaceChildren(); dates.replaceChildren(); [area, dim, line].forEach(p => p.setAttribute('d', ''));
    const gridLine = yy => svgEl('line', 'sc-grid-line', grid, { x1: 0, x2: PW, y1: Math.round(yy) + 0.5, y2: Math.round(yy) + 0.5 });
    if (el.dataset.state !== 'ready') { emptyTitle.textContent = total <= 1 ? 'Aún no hay datos suficientes' : 'Sin sesiones en este periodo'; emptyMsg.textContent = total <= 1 ? 'La gráfica aparece a partir de dos sesiones.' : 'Prueba con un rango más largo.'; plot.setAttribute('aria-label', emptyTitle.textContent); for (let i = 0; i < 4; i++) gridLine(TOP + i * PH / 3); return; }
    metric = points.every(p => p.kg === 0) ? 'reps' : 'kg'; const values = points.map(p => p[metric]), min = Math.min(...values), max = Math.max(...values), span = max - min || Math.max(1, Math.abs(max) * 0.1), lo = min - span * .15, hi = max + span * .15;
    let step = niceStep((hi - lo) / 3), d0, d1; do { d0 = Math.floor(lo / step) * step; d1 = Math.ceil(hi / step) * step; if (d0 < 0 && min >= 0) d0 = 0; if (Math.round((d1 - d0) / step) + 1 <= 6) break; step *= 2; } while (true);
    y = v => TOP + (1 - (v - d0) / (d1 - d0)) * PH;
    for (let i = 0; i <= Math.round((d1 - d0) / step); i++) { const tick = round2(d0 + i * step), yy = y(tick); gridLine(yy); const t = svgEl('text', 'sc-axis', grid, { x: W - 2, y: yy + 4, 'text-anchor': 'end' }); t.textContent = formatNumber(tick); }
    [0, points.length - 1].forEach((i, j) => { const t = svgEl('text', 'sc-axis-date', dates, { x: j ? PW : 0, y: H - 6, 'text-anchor': j ? 'end' : 'start' }); t.textContent = formatDateShort(points[i].date); });
    const x = i => 4 + i * (PW - 8) / (points.length - 1), d = points.map((p, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(p[metric]).toFixed(1)}`).join(' ');
    line.setAttribute('d', d); dim.setAttribute('d', d); area.setAttribute('d', `${d} L ${x(points.length - 1).toFixed(1)} ${BASE} L ${x(0).toFixed(1)} ${BASE} Z`);
    const first = values[0], last = values.at(-1); el.dataset.trend = last - first >= 0 ? 'up' : 'down'; rest(); plot.setAttribute('aria-label', `Evolución de ${metric === 'kg' ? 'peso' : 'repeticiones'}: de ${formatNumber(first)} a ${formatNumber(last)} ${metric === 'kg' ? 'kg' : 'repes'} en ${RANGE_LABEL[range]}`);
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const len = line.getTotalLength(); line.animate([{ strokeDasharray: len, strokeDashoffset: len }, { strokeDasharray: len, strokeDashoffset: 0 }], { duration: 450, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }); area.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 100, easing: 'ease-out', fill: 'backwards' }); header.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 200 }); }
  }
  function select(e) { const i = clamp(Math.round((e.clientX - plot.getBoundingClientRect().left - 4) / (PW - 8) * (points.length - 1)), 0, points.length - 1); if (i === selected) return; selected = i; const p = points[i], x = 4 + i * (PW - 8) / (points.length - 1); attr(left, { width: x }); attr(right, { x, width: W - x }); attr(cursorLine, { x1: x, x2: x, y1: TOP, y2: BASE }); attr(dot, { cx: x, cy: y(p[metric]) }); num.textContent = formatNumber(p[metric]); unit.textContent = metric === 'kg' ? `kg ${TIMES} ${p.reps}` : 'repes'; date.textContent = formatDateLong(p.date); haptic('light'); }
  function down(e) { if (el.dataset.state !== 'ready' || (e.pointerType === 'mouse' && e.button !== 0) || active !== null) return; e.stopPropagation(); active = e.pointerId; plot.setPointerCapture(e.pointerId); el.classList.add('is-scrubbing'); select(e); }
  function move(e) { if (e.pointerId === active) select(e); }
  function up(e) { if (e.pointerId === active) end(); }
  function click(e) { const r = e.currentTarget.dataset.range; if (r === range) return; range = r; haptic('light'); draw(true); onRangeChange?.(range); }
  buttons.forEach(b => b.addEventListener('click', click)); plot.addEventListener('pointerdown', down); plot.addEventListener('pointermove', move); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => plot.addEventListener(n, up));
  const observer = new ResizeObserver(() => { if (plot.clientWidth !== lastWidth) { lastWidth = plot.clientWidth; draw(); } }); observer.observe(plot); draw();
  return { el, setData(next, { animate = false } = {}) { data = next; draw(animate); }, setRange(r) { if (r !== range) { range = r; draw(true); } }, destroy() { observer.disconnect(); buttons.forEach(b => b.removeEventListener('click', click)); plot.removeEventListener('pointerdown', down); plot.removeEventListener('pointermove', move); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => plot.removeEventListener(n, up)); } };
}
