import { bobs } from '../engine/pendulum.js';
import { strip, ringPoints, ball, line, dot, alpha, text } from './pen.js';

export default {
  hint: 'The pink one is the first copy, the blue one the last.',
  draw(g, W, H, s, { pal, small }) {
    const reach = (s.p.l1 + s.p.l2) * 1.12, k = Math.min(W, H) / 2 / reach, P = (x, y) => [W / 2 + x * k, H / 2 - y * k], n = s.p.copies, O = P(0, 0), size = Math.min(1, k / 90) * (small ? 0.8 : 1) + 0.15;
    if (!small) { g.beginPath(); g.arc(...O, (s.p.l1 + s.p.l2) * k, 0, 2 * Math.PI); g.strokeStyle = pal.grid; g.lineWidth = 1.5; g.stroke(); }
    const two = [[1, n - 1, pal.second], [0, 0, pal.accent]];
    for (const [t, c, color] of two) if (c || t === 0) { const b = bobs(s, c); strip(g, ringPoints(s.trails[t], P, 2, P(b[2], b[3])), { width: 8 * size, fill: color, edge: pal.scrapEdge, shadow: pal.shade }); }
    // everyone in between: one path, thin
    g.beginPath(); for (let c = 1; c < n - 1; c++) { const b = bobs(s, c); g.moveTo(...O); g.lineTo(...P(b[0], b[1])); g.lineTo(...P(b[2], b[3])); }
    g.strokeStyle = alpha(pal.ink, Math.max(0.16, Math.min(0.5, 14 / n))); g.lineWidth = 1.2; g.lineJoin = 'round'; g.setLineDash([]); g.stroke();
    g.beginPath(); for (let c = 1; c < n - 1; c++) { const b = bobs(s, c), [x, y] = P(b[2], b[3]); g.moveTo(x + 3 * size, y); g.arc(x, y, 3 * size, 0, 2 * Math.PI); } g.fillStyle = pal.inkMuted; g.fill();
    for (const [, c, color] of n > 1 ? two : two.slice(1)) {
      const b = bobs(s, c), p = P(b[0], b[1]), q = P(b[2], b[3]); line(g, [O, p, q], pal.shadowInk, 7 * size); line(g, [O, p, q], pal.scrapEdge, 4 * size);
      ball(g, ...p, (7 + 2.4 * Math.cbrt(s.p.m1)) * size, color, pal.scrapEdge, pal.shadowInk); ball(g, ...q, (7 + 2.4 * Math.cbrt(s.p.m2)) * size, color, pal.scrapEdge, pal.shadowInk);
    }
    dot(g, ...O, 6 * size, pal.ink); dot(g, ...O, 3 * size, pal.bg);
    if (!small && n > 1) { dot(g, 22, 24, 6, pal.accent); text(g, 'First copy', 36, 29, pal.ink); dot(g, 22, 48, 6, pal.second); line(g, [[15, 48], [29, 48]], pal.scrapEdge, 2); text(g, `Copy ${n}`, 36, 53, pal.ink); }
  },
};
