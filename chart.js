// Charts on a canvas: thin lines or bars, named at their ends, a cross line that reads out values, and the same numbers as a table.
import { el } from './kit.js';
import { svg } from './ui.js';
import { SERIES, FONT, line, mark, text } from './views/pen.js';
import { fmt, ticks, tickText } from './fmt.js';
import { rangeOf, spanOf, stepTicks, usable } from './axes.js';

const HIGH = 190, LEFT = 58, FOOT = 26, TOP = 12, ROWS = 12;
/** One shape for every chart: {x, xName, y:[{name, values, bars?, dashed?, slot?: its fixed place among the series colours}], log, floor, unit, note}. first: the shortest x axis; grain: one step; least: the lowest height of a linear y axis. */
export function dataOf(run, def) {
  if (def.profile) return { log: false, ...run.exp.profile(run.state, def.id) };
  return { x: run.trace.t, xName: run.exp.clock, y: def.series.map((s) => ({ name: s.name, values: run.trace.y[s.id] })), log: def.log, floor: def.floor, unit: def.unit, least: def.least, first: run.exp.first(run.setup.params), grain: run.exp.dt(run.setup.params) };
}
export function makeChart(def, { heading = true, who = '' } = {}) {
  const canvas = el('canvas.chart-canvas', { tabIndex: 0, role: 'img' }), tip = el('div.chart-tip', { hidden: true }), key = el('div.chart-key'), note = el('p.chart-note.ct-note', { hidden: true });
  const table = el('table.ct-table'), more = el('details.chart-more', { ontoggle: () => fill() }, el('summary', {}, 'Show Numbers'), el('div.chart-table', {}, table));
  const node = el('figure.chart', {}, heading && el('figcaption', {}, el('strong', {}, def.name), def.unit && el('span', {}, def.unit)), key, el('div.chart-area', {}, canvas, tip), note, more);
  const g = canvas.getContext('2d'); let d = null, range = null, pal = null, at = null, keyed = '', W = 0, spans = null;

  function draw(data, look, shared) {
    d = data; range = shared ?? rangeOf([d]); pal = look;
    const names = d.y.length > 1 ? d.y.map((s) => s.name).join('|') : '';
    if (names !== keyed) { keyed = names; key.replaceChildren(...(d.y.length > 1 ? d.y.map((s, i) => { const q = SERIES[s.slot ?? i]; return el('span', {}, svg('svg', { viewBox: '0 0 30 14', width: 30, height: 14, 'aria-hidden': 'true' }, s.bars ? svg('rect', { x: 9, y: 2, width: 12, height: 12, rx: 2, fill: `var(--${q.color})` }) : svg('path', { d: 'M1 7H29', stroke: `var(--${q.color})`, 'stroke-width': 2.5, 'stroke-dasharray': s.dashed ? '6 4' : q.dash?.join(' ') })), s.name); }) : [])); }
    note.textContent = d.note ?? ''; note.hidden = !d.note; canvas.setAttribute('aria-label', label()); paint();
  }
  const label = () => `${def.name}${who ? `, ${who}` : ''}. ${d.y.map((s) => { let k = s.values.length - 1; while (k > 0 && !usable(s.values[k], d)) k--; return `${s.name}: ${def.profile ? 'see the numbers below' : `${fmt(s.values[k], 3)} ${d.unit ?? ''} now`}`; }).join('. ')}`;
  function paint() {
    const css = canvas.clientWidth, scale = Math.min(2, devicePixelRatio || 1); if (!css || !d) return;
    if (canvas.width !== Math.round(css * scale)) { canvas.width = Math.round(css * scale); canvas.height = HIGH * scale; } W = css;
    g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, W, HIGH);
    const names = d.y.length > 1 && !def.profile && W > 380; g.font = FONT; const right = names ? Math.min(150, Math.max(...d.y.map((s) => g.measureText(s.name).width)) + 22) : 14;
    const n = d.x.length, gap = n > 1 ? d.x[1] - d.x[0] : 1, [x0, x1] = d.y.some((s) => s.bars) ? [0, d.x[n - 1] + gap / 2] : spanOf(d.x, d.first ?? 1), [lo, hi] = range;
    const X = (v) => LEFT + ((v - x0) / (x1 - x0 || 1)) * (W - LEFT - right), Y = (v) => { const t = d.log ? (Math.log10(Math.max(v, lo)) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) : (v - lo) / (hi - lo); return HIGH - FOOT - t * (HIGH - FOOT - TOP); };
    spans = { X, n };
    const decades = Math.round(Math.log10(hi / lo)), marks = d.log ? Array.from({ length: decades + 1 }, (_, i) => lo * 10 ** i).filter((_, i) => i % Math.ceil(decades / 4) === 0) : ticks(lo, hi, 3);
    g.beginPath(); for (const v of marks) { const y = Math.round(Y(v)) + 0.5; g.moveTo(LEFT, y); g.lineTo(W - right, y); } g.strokeStyle = pal.grid; g.lineWidth = 1; g.setLineDash([]); g.stroke();
    for (const v of marks) text(g, d.log ? v.toExponential(0).replace('e+', 'e') : tickText(v), LEFT - 8, Y(v) + 5, pal.inkMuted, 'right');
    const xt = stepTicks(x0, x1, W < 420 ? 3 : 5, d.grain), nameWide = g.measureText(d.xName).width; for (const v of xt) if (X(v) < W - right - nameWide - 26) text(g, tickText(v), X(v), HIGH - 6, pal.inkMuted, 'center'); text(g, d.xName, W - right, HIGH - 6, pal.inkMuted, 'right');
    const ends = [];
    d.y.forEach((s, i) => {
      const q = SERIES[s.slot ?? i], color = pal[q.color];
      if (s.bars) { const w = Math.min(24, X(gap) - X(0) - 2); g.beginPath(); s.values.forEach((v, k) => { const h = Y(lo) - Y(Math.min(v, hi)); if (h > 0.5) g.roundRect(X(d.x[k]) - w / 2, Y(lo) - h, w, h, [Math.min(4, h, w / 2), Math.min(4, h, w / 2), 0, 0]); }); g.fillStyle = color; g.fill(); return; }
      let run = [], last = null; const stroke = () => { if (run.length > 1) { if (d.y.some((o) => o.bars)) line(g, run, pal.surface, 5); line(g, run, color, 2, s.dashed ? [6, 4] : q.dash); } run = []; };
      s.values.forEach((v, k) => { if (usable(v, d)) { last = [X(d.x[k]), Y(v)]; run.push(last); } else stroke(); }); stroke();
      if (last && !def.profile) { mark(g, q.shape, last[0], last[1], 4.5, color, pal.surface); if (names) ends.push([s.name, last]); }
    });
    // a name beside each end, only where they do not run into each other; the key above always has them
    ends.sort((a, b) => a[1][1] - b[1][1]).forEach(([name, [x, y]], i) => { if ((i === 0 || y - ends[i - 1][1][1] > 17) && (i === ends.length - 1 || ends[i + 1][1][1] - y > 17)) text(g, name, x + 12, y + 5, pal.ink); });
    if (at !== null && n) { at = Math.min(at, n - 1); const x = X(d.x[at]); line(g, [[x, TOP], [x, HIGH - FOOT]], pal.inkMuted, 1); d.y.forEach((s, i) => { if (!s.bars && usable(s.values[at], d)) mark(g, SERIES[s.slot ?? i].shape, x, Y(s.values[at]), 4.5, pal[SERIES[s.slot ?? i].color], pal.surface); }); readout(x); } else tip.hidden = true;
  }
  function readout(x) {
    tip.replaceChildren(el('div', {}, `${fmt(d.x[at], 4)} ${d.xName}`), ...d.y.map((s) => el('div', {}, el('strong', {}, fmt(s.values[at], 3)), ` ${s.name}`))); tip.hidden = false;
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, x + (x > W * 0.6 ? -tip.offsetWidth - 12 : 12)))}px`;
  }
  const nearest = (px) => { let best = 0; for (let k = 1; k < spans.n; k++) if (Math.abs(spans.X(d.x[k]) - px) < Math.abs(spans.X(d.x[best]) - px)) best = k; return best; };
  canvas.onpointermove = canvas.onpointerdown = (e) => { if (d?.x.length) { at = nearest(e.offsetX); paint(); } }; canvas.onpointerleave = canvas.onblur = () => { at = null; paint(); };
  canvas.onkeydown = (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by || !d?.x.length) return; e.preventDefault(); const n = d.x.length; at = at === null ? n - 1 : Math.max(0, Math.min(n - 1, at + by * Math.max(1, Math.round(n / 40)))); paint(); };
  function fill() {
    if (!more.open || !d) return; const n = d.x.length, all = Math.min(n, def.profile ? n : ROWS), pick = Array.from({ length: all }, (_, i) => (all < 2 ? 0 : Math.round((i * (n - 1)) / (all - 1))));
    table.replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, d.xName), ...d.y.map((s) => el('th', {}, s.name)))), el('tbody', {}, pick.map((k) => el('tr', {}, el('td', {}, fmt(d.x[k], 4)), ...d.y.map((s) => el('td', {}, fmt(s.values[k], 4)))))));
  }
  new ResizeObserver(() => paint()).observe(canvas);
  return { node, def, draw, fill };
}
