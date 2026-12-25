import { circleAt, radius, KMS } from '../engine/orbits.js';
import orbits from '../engine/orbits.js';
import { strip, ringPoints, ball, line, dot, text, tag } from './pen.js';
import { fmt, ticks } from '../fmt.js';

const scaleOf = (W, H, s) => Math.min(W, H * 1.6) / s.p.view;
const to = (W, H, s) => { const k = scaleOf(W, H, s); return (x, y) => [W / 2 + x * k, H / 2 - y * k]; };
const SPEED = 2 * Math.PI;   // a pull of 1 AU throws at the Earth's own speed

export default {
  hint: 'Tap to put a planet on a round orbit. Pull and let go to throw one.',
  key: 'Arrow keys move the cross, Enter places a planet.',
  at: (W, H, s, px, py) => { const k = scaleOf(W, H, s); return { x: (px - W / 2) / k, y: (H / 2 - py) / k }; },
  tap: (lab, a) => lab.act('throw', a),
  pull(lab, a, b, over) { if (!over) return { a, b, vx: (a.x - b.x) * SPEED, vy: (a.y - b.y) * SPEED }; lab.act('throw', { x: a.x, y: a.y, vx: (a.x - b.x) * SPEED, vy: (a.y - b.y) * SPEED }); return null; },
  full: (run) => (run.state.n >= 24 ? 'There are 24 bodies, which is the limit. Reset to start again.' : ''),
  draw(g, W, H, s, { pal, small, aim }) {
    const P = to(W, H, s), k = scaleOf(W, H, s), size = small ? 0.75 : 1;
    if (!small) {
      const step = ticks(0, s.p.view, 6)[1] || 1; g.beginPath();
      for (let v = 0; v <= s.p.view * 1.7; v += step) for (const q of v ? [v, -v] : [0]) { const [x] = P(q, 0), [, y] = P(0, q); g.moveTo(x, 0); g.lineTo(x, H); g.moveTo(0, y); g.lineTo(W, y); }
      g.strokeStyle = pal.grid; g.lineWidth = 1; g.stroke();
      const w = step * k; line(g, [[16, H - 18], [16 + w, H - 18]], pal.ink, 2); text(g, `${+step.toPrecision(3)} AU`, 16, H - 26, pal.ink);
    }
    const paint = (i) => (s.m[i] >= 0.05 ? [pal.accent, pal.second, pal.scrap, pal.support, pal.accent][i % 5] : s.m[i] >= 0.005 ? pal.second : pal.scrap);
    const order = Array.from({ length: s.n }, (_, i) => i).sort((a, b) => s.m[a] - s.m[b]);
    for (const i of order) { const heavy = s.m[i] >= 0.005; strip(g, ringPoints(s.trails[i], P, 3, P(s.x[i], s.y[i])), { width: (heavy ? 7 : 4.5) * size, fill: paint(i), edge: paint(i) === pal.scrap ? pal.onScrap : pal.scrapEdge, shadow: pal.shade }); }
    for (const i of order) {
      const [x, y] = P(s.x[i], s.y[i]), r = Math.max(s.m[i] >= 0.05 ? 11 * Math.cbrt(s.m[i]) + 2 : s.m[i] >= 0.005 ? 8 : 4.2, radius(s.m[i]) * k) * size;
      if (s.m[i] >= 0.005) ball(g, x, y, r, paint(i), pal.scrapEdge, pal.shadowInk); else { dot(g, x, y, r + 1.8, pal.shadowInk); dot(g, x, y, r, pal.scrapEdge); }
    }
    if (!aim) return;
    const { a, b, vx, vy } = aim, way = orbits.foresee(s, { x: a.x, y: a.y, vx, vy }, 1.5), from = P(a.x, a.y), end = P(b.x, b.y);
    line(g, way.x.map((x, i) => P(x, way.y[i])), pal.ink, 1.5, [5, 5]); line(g, [from, end], pal.accentText, 2.5); dot(g, ...from, 6, pal.scrapEdge);
    const c = circleAt(s, a.x, a.y); tag(g, `${fmt(Math.hypot(vx, vy) * KMS, 3)} km/s, a circle needs ${fmt(Math.hypot(c.vx, c.vy) * KMS, 3)}`, end[0] + 10, end[1] + 10, W, H, pal.scrap, pal.onScrap);
  },
};
