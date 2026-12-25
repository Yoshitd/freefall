import { picture, SPAN } from '../engine/net.js';
import { line, dot, alpha, mix, text } from './pen.js';
import { halftoneFor } from './halftone.js';

/** Where everything goes: the map, and the network beside it or under it. */
function plan(W, H, s, small) {
  const sizes = s.net.lay.sizes, hidden = sizes.slice(1, -1), pad = small ? 8 : 14, wide = W > H * 1.25 && hidden.length > 0 && !(small && W < 300);
  const map = !hidden.length ? Math.min(W, H) - 2 * pad : wide ? Math.min(H - 2 * pad, W * 0.5) : Math.min(W - 2 * pad, H * 0.58);
  const mx = wide ? W - map - pad : (W - map) / 2, my = wide || !hidden.length ? (H - map) / 2 : pad, nx = pad, ny = wide ? pad : my + map + pad + 6, nw = wide ? mx - 3 * pad : W - 2 * pad, nh = wide ? H - 2 * pad : H - ny - pad;
  const across = wide, cols = hidden.length, most = Math.max(1, ...hidden), slot = across ? nh / most : nw / most, tile = Math.max(8, Math.min(slot - (small ? 2 : 4), (across ? nw / (cols + 0.5) : nh / (cols + 0.2)) * 0.62, small ? 26 : 46));
  const spot = (l, j) => { const c = hidden[l], a = (across ? nw : nh) * ((l + 0.75) / (cols + 0.5)), q = (across ? nh : nw) / 2 + (j - (c - 1) / 2) * slot; return across ? [nx + a, ny + q] : [nx + q, ny + a]; };
  const input = (i) => (across ? [nx + 6, ny + nh / 2 + (i - 0.5) * Math.min(80, nh / 3)] : [nx + nw / 2 + (i - 0.5) * nw * 0.4, ny]), exit = across ? [mx - 4, my + map / 2] : [mx + map / 2, ny + nh + 4];
  return { map, mx, my, hidden, tile, spot, input, exit };
}
const SIDE = 36, shown = new WeakMap();
/** The network's answer over the map, computed again only every few frames: it is the dearest part of this experiment. */
function see(s, small, slow) {
  let q = shown.get(s); const big = s.net.w.length > 200 ? 10 : 5;
  if (!q || (s.t !== q.t && ++q.age > (slow ? 2 : 1) * big)) shown.set(s, q = { ...picture(s, SIDE), t: s.t, age: 0, version: (q?.version ?? 0) + 1 });
  return q;
}

export default {
  hint: 'Tap the map to add a point. The first one clears the ready-made set.',
  key: 'Arrow keys move the cross, Enter adds a point.',
  tools: [{ id: 'one', name: 'Pink' }, { id: 'zero', name: 'Blue' }],
  at(W, H, s, px, py) { const { map, mx, my } = plan(W, H, s, false), x = ((px - mx) / map) * 2 * SPAN - SPAN, y = SPAN - ((py - my) / map) * 2 * SPAN; return Math.abs(x) <= SPAN && Math.abs(y) <= SPAN ? { x, y } : null; },
  tap(lab, a, tool) { if (lab.run.setup.params.data !== 'own') lab.set({ data: 'own' }); return lab.act('point', { x: a.x, y: a.y, kind: tool === 'zero' ? 0 : 1 }); }, brush: 0.12,
  clear: { name: 'Remove My Points', when: (s) => s.p.data === 'own' && s.points.length > 0, act: 'clear' },
  extra: { name: 'Check The Slope', act: 'check', help: 'Compares backprop with finite differences on this very network.' },
  draw(g, W, H, s, { pal, small, scale = 1 }) {
    const { map, mx, my, hidden, tile, spot, input, exit } = plan(W, H, s, small), q = see(s, small, small), { sizes, at } = s.net.lay, w = s.net.w;
    // the map as halftone: pink dots where it says pink, blue rings where it says blue; the size is how sure it is
    const z = Math.min(1.5, scale), tone = halftoneFor(g.canvas, 'map', Math.round(map * z), Math.round(map * z), SIDE, SIDE), look = `${q.version} ${pal.id}`;
    if (tone.look !== look) { tone.look = look; for (let k = 0; k < q.out.length; k++) tone.size[k] = 2 * q.out[k] - 1; tone.paint({ back: pal.surface, up: mix(pal.surface, pal.accent, 0.62), down: mix(pal.surface, pal.s2, 0.8), ring: (small ? 1 : 1.5) * z }); }
    g.drawImage(tone.canvas, mx, my, map, map);
    const px = (x) => mx + ((x + SPAN) / (2 * SPAN)) * map, py = (y) => my + ((SPAN - y) / (2 * SPAN)) * map, r = small ? 2.4 : Math.max(3, map / 95);
    // kinds differ in shape as well as colour
    g.save(); g.beginPath(); g.rect(mx, my, map, map); g.clip(); g.lineWidth = 1.4; g.strokeStyle = pal.shadowInk;
    g.beginPath(); for (const [x, y, k] of s.points) if (k) { g.moveTo(px(x) + r, py(y)); g.arc(px(x), py(y), r, 0, 6.2832); } g.fillStyle = pal.scrapEdge; g.fill(); g.stroke(); g.beginPath(); for (const [x, y, k] of s.points) if (k) { g.moveTo(px(x) + r * 0.62, py(y)); g.arc(px(x), py(y), r * 0.62, 0, 6.2832); } g.fillStyle = pal.accent; g.fill();
    g.beginPath(); for (const [x, y, k] of s.points) if (!k) g.rect(px(x) - r, py(y) - r, 2 * r, 2 * r); g.fillStyle = pal.scrapEdge; g.fill(); g.stroke(); g.beginPath(); for (const [x, y, k] of s.points) if (!k) g.rect(px(x) - r * 0.62, py(y) - r * 0.62, 1.24 * r, 1.24 * r); g.fillStyle = pal.second; g.fill(); g.restore();
    g.strokeStyle = pal.line; g.lineWidth = 1.5; g.strokeRect(mx, my, map, map);
    if (!hidden.length) return;
    // weights as lines: thickness is size, solid pink is positive, dashed blue is negative
    const bins = Array.from({ length: 12 }, () => new Path2D());   // six strengths of each sign, so that all lines take twelve strokes
    const wire = (a, b, v) => { const t = Math.min(1, Math.abs(v) / 3); if (t < 0.03) return; const k = Math.min(5, Math.floor(t * 6)) + (v > 0 ? 0 : 6); bins[k].moveTo(...a); bins[k].lineTo(...b); };
    for (let l = 1; l < sizes.length; l++) { const m = sizes[l - 1]; for (let j = 0; j < sizes[l]; j++) for (let i = 0; i < m; i++) wire(l === 1 ? input(i) : spot(l - 2, i), l === sizes.length - 1 ? exit : spot(l - 1, j), w[at[l - 1] + j * (m + 1) + i]); }
    g.lineCap = 'butt'; bins.forEach((path, k) => { const t = ((k % 6) + 0.6) / 6; g.strokeStyle = alpha(k < 6 ? pal.accent : pal.s2, 0.25 + 0.7 * t); g.lineWidth = (0.6 + 4 * t) * (small ? 0.6 : 1); g.setLineDash(k < 6 ? [] : [5, 4]); g.stroke(path); }); g.setLineDash([]);
    q.tiles ??= hidden.map((c, l) => Array.from({ length: c }, (_, j) => stamp(q.maps[l][j], pal)));
    if (q.theme !== pal.id) { q.theme = pal.id; q.tiles = hidden.map((c, l) => Array.from({ length: c }, (_, j) => stamp(q.maps[l][j], pal))); }
    g.imageSmoothingEnabled = false; hidden.forEach((c, l) => { for (let j = 0; j < c; j++) { const [x, y] = spot(l, j); g.fillStyle = pal.shadowInk; g.fillRect(x - tile / 2 + 2, y - tile / 2 + 3, tile, tile); g.drawImage(q.tiles[l][j], x - tile / 2, y - tile / 2, tile, tile); g.strokeStyle = pal.scrapEdge; g.lineWidth = 1.5; g.strokeRect(x - tile / 2, y - tile / 2, tile, tile); } }); g.imageSmoothingEnabled = true;
    for (const i of [0, 1]) { const [x, y] = input(i); dot(g, x, y, small ? 3 : 5, pal.ink); if (!small) text(g, i ? 'y' : 'x', x, y - 10, pal.ink, 'center'); }
  },
};
/** One neuron's output over the map as a small picture: pink high, blue low, from its own least to most. */
function stamp(map, pal) {
  const c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d'), img = g.createImageData(SIDE, SIDE); let top = 1e-6; for (const v of map) top = Math.max(top, Math.abs(v));
  const read = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), mid = read(pal.surface), hi = read(pal.accent), lo = read(pal.s2);
  for (let k = 0; k < map.length; k++) { const v = Math.round((map[k] / top) * 4) / 4, to = v > 0 ? hi : lo, t = Math.abs(v); for (let i = 0; i < 3; i++) img.data[4 * k + i] = mid[i] + (to[i] - mid[i]) * t; img.data[4 * k + 3] = 255; }
  g.putImageData(img, 0, 0); return c;
}
