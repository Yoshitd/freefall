import { SURFACES } from '../engine/descent.js';
import { line, once, mixRgb, mix, mark, SERIES, text } from './pen.js';

const LEVELS = 15, seen = new Map();
/** Height as 0..1 on a log scale, so that a long valley floor still shows its slope. */
function tall(id) {
  if (!seen.has(id)) { const { box: [a, b, c, d], f, low } = SURFACES[id]; let top = 0; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) top = Math.max(top, f(a + ((b - a) * i) / 40, c + ((d - c) * j) / 40) - low); const all = Math.log1p(top * 4); seen.set(id, (x, y) => Math.min(1, Math.log1p(4 * Math.max(0, f(x, y) - low)) / all)); }
  return seen.get(id);
}
function plan(W, H, s, small) {
  const pad = small ? 6 : 12, NAMES = small ? 0 : 22, relief = !small || W > H * 1.7, wide = W > H * 1.25, size = !relief ? Math.min(W, H) - 2 * pad : wide ? Math.min(H - 2 * pad, W * 0.52) : Math.min(W - 2 * pad, H * 0.56);
  const map = { x: wide && relief ? pad : (W - size) / 2, y: wide || !relief ? (H - size) / 2 : pad, size }, side = !relief ? null : wide ? { x: map.x + size + 2 * pad, y: pad, w: W - map.x - size - 3 * pad, h: H - 2 * pad } : { x: pad, y: map.y + size + pad + NAMES, w: W - 2 * pad, h: H - size - 3 * pad - NAMES };
  return { map, side };
}
const share = (l) => 0.04 + 0.5 * (l / (LEVELS - 1)), tone = (pal, l) => mix(pal.bg, pal.line, share(l));
/** Levels as stacked sheets: each band one flat tone, a lit edge above and a hard shadow below. */
function sheets(q, c, size, id, pal) {
  const [a, b, lo, hi] = SURFACES[id].box, t = tall(id), n = c.width, img = q.createImageData(n, n), lv = new Uint8Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) lv[k] = Math.min(LEVELS - 1, Math.floor(t(a + ((b - a) * (i + 0.5)) / n, hi - ((hi - lo) * (j + 0.5)) / n) * LEVELS));
  const tones = Array.from({ length: LEVELS }, (_, l) => mixRgb(pal.bg, pal.line, share(l))), dark = mixRgb(pal.shadowInk, pal.bg, pal.id === 'paper' ? 0.55 : 0.1), lit = mixRgb(pal.line, pal.scrapEdge, 0.35), off = Math.max(2, Math.round((3 * n) / size));
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const l = lv[k]; let tone = tones[l]; if (i >= off && j >= off && lv[k - off * n - off] > l) tone = dark; if ((i + 1 < n && lv[k + 1] < l) || (j + 1 < n && lv[k + n] < l) || (i && lv[k - 1] < l) || (j && lv[k - n] < l)) tone = lit; img.data.set([...tone, 255], 4 * k); }
  q.setTransform(1, 0, 0, 1, 0, 0); q.putImageData(img, 0, 0);
}
/** From above and in front: back rows first, so that the front covers what is behind it. */
function hill(r) { const ROWS = 44; return { ROWS, P(id, x, y) { const [a, b, c, d] = SURFACES[id].box, u = (x - a) / (b - a), v = (y - c) / (d - c), shrink = 1 - 0.24 * v; return [r.x + r.w / 2 + (u - 0.5) * r.w * shrink, r.y + r.h * 0.97 - v * r.h * 0.62 - tall(id)(x, y) * r.h * 0.28 * (1 - 0.2 * v)]; } }; }
function relief(q, r, id, pal) {
  const [a, b, c, d] = SURFACES[id].box, { ROWS, P } = hill(r), N = 60, at = (i, j) => [a + ((b - a) * i) / N, c + ((d - c) * j) / ROWS]; q.lineJoin = 'round';
  for (let j = ROWS - 1; j >= 0; j--) {
    for (let i = 0; i < N; i++) { const l = Math.min(LEVELS - 1, Math.floor(tall(id)(...at(i + 0.5, j + 0.5)) * LEVELS)); q.beginPath(); for (const [u, v] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) q.lineTo(...P(id, ...at(u, v))); q.closePath(); q.fillStyle = q.strokeStyle = tone(pal, l); q.lineWidth = 0.7; q.fill(); q.stroke(); }
    line(q, Array.from({ length: N + 1 }, (_, i) => P(id, ...at(i, j))), mix(pal.line, pal.scrapEdge, 0.3 * (1 - j / ROWS)), 0.8);
  }
}

export default {
  hint: 'Tap the map to choose where all four start.',
  key: 'Arrow keys move the cross, Enter starts there.',
  at(W, H, s, px, py) { const { map } = plan(W, H, s, false), [a, b, c, d] = s.surface.box, u = (px - map.x) / map.size, v = (py - map.y) / map.size; return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { x: a + u * (b - a), y: d - v * (d - c) } : null; },
  tap: (lab, a) => lab.act('start', a),
  draw(g, W, H, s, { pal, small, scale = 1 }) {
    const { map, side } = plan(W, H, s, small), id = s.p.surface, [a, b, c, d] = s.surface.box, z = Math.min(1.5, scale);
    const sheet = once(g.canvas, 'sheets', `${id} ${map.size | 0} ${pal.id}`, map.size, map.size, z, (q, can) => sheets(q, can, map.size, id, pal));
    g.drawImage(sheet, map.x, map.y, map.size, map.size); g.strokeStyle = pal.line; g.lineWidth = 1.5; g.setLineDash([]); g.strokeRect(map.x, map.y, map.size, map.size);
    const M = (x, y) => [map.x + ((x - a) / (b - a)) * map.size, map.y + ((d - y) / (d - c)) * map.size];
    for (const [x, y] of s.surface.at) { const [X, Y] = M(x, y); line(g, [[X - 7, Y], [X + 7, Y]], pal.ink, 2); line(g, [[X, Y - 7], [X, Y + 7]], pal.ink, 2); }
    const views = [[(x, y) => M(x, y), map.x, map.y, map.size, map.size]];
    if (side && side.h > 60 && side.w > 60) { const pic = once(g.canvas, 'relief', `${id} ${side.w | 0} ${side.h | 0} ${pal.id}`, W, H, scale, (q) => relief(q, side, id, pal)); g.drawImage(pic, 0, 0, W, H); const h = hill(side); views.push([(x, y) => h.P(id, Math.min(b, Math.max(a, x)), Math.min(d, Math.max(c, y))), side.x, side.y, side.w, side.h]); }
    for (const [P, x, y, w, h] of views) {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      s.runners.forEach((r, i) => { const pts = []; for (let k = 0; k < r.path.length; k += 2) pts.push(P(r.path[k], r.path[k + 1])); line(g, pts, pal.casing, small ? 3.5 : 5); line(g, pts, pal[SERIES[i].color], small ? 1.8 : 2.4, SERIES[i].dash); });
      s.runners.forEach((r, i) => { if (!r.lost) { const [X, Y] = P(r.w[0], r.w[1]); mark(g, SERIES[i].shape, X, Y, small ? 4 : 6.5, pal[SERIES[i].color], pal.casing); } }); g.restore();
    }
    if (small) return;
    // names beside their marks, on the free ground above the map or under it
    let x = map.y > 40 ? map.x : 14; const y = map.y > 40 ? map.y - 22 : map.y + map.size + 20;
    s.runners.forEach((r, i) => { const name = r.lost ? `${r.name}, lost` : r.name; mark(g, SERIES[i].shape, x + 6, y, 5.5, pal[SERIES[i].color]); text(g, name, x + 17, y + 5, pal.ink); x += g.measureText(name).width + 30; });
  },
};
