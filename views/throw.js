import { strip, line, dot, ball, text, tag, rough, alpha } from './pen.js';
import { fmt, ticks } from '../fmt.js';

/** Metres shown: everything thrown so far, the planned flight and the best one. Kept from shrinking and growing with each frame. */
function frame(W, H, s, small) {
  const far = Math.max(4, ...s.past.map((q) => q.range), s.plan?.range ?? 0, s.best?.range ?? 0, s.now.b[0]), high = Math.max(2.4, ...s.past.map((q) => q.top), s.plan?.top ?? 0, s.p.height);
  const left = small ? 18 : 46, foot = small ? 20 : 54, k = Math.min((W - left - (small ? 14 : 60)) / far, (H - foot - (small ? 14 : 44)) / high);
  return { k, left, foot, P: (x, y) => [left + x * k, H - foot - y * k] };
}
export default {
  hint: 'Pull from the ball to aim: direction is the angle, length is the speed.',
  at(W, H, s, px, py) { const { k, left, foot } = frame(W, H, s, false); return { x: (px - left) / k, y: (H - foot - py) / k, px, py }; },
  /** Aiming works in screen lengths: 2 pixels are 1 m/s. */
  pull(lab, a, b, over) {
    const dx = b.px - a.px, dy = a.py - b.py, long = Math.hypot(dx, dy); if (long < 6) return null;
    const speed = Math.min(100, Math.max(1, Math.round(long / 2))), angle = Math.min(90, Math.max(0, Math.round((Math.atan2(dy, dx) * 180) / Math.PI)));
    if (over) lab.set({ speed, angle }, true); return over ? null : { dx, dy, speed, angle };
  },
  draw(g, W, H, s, { pal, small, aim }) {
    const { k, P, left, foot } = frame(W, H, s, small), ground = H - foot;
    if (!small) { g.beginPath(); for (const v of ticks(0, (W - left) / k, 6)) { const [x] = P(v, 0); if (x > W - 30) continue; g.moveTo(x, 0); g.lineTo(x, ground); } for (const v of ticks(0, ground / k, 4)) { const [, y] = P(0, v); g.moveTo(0, y); g.lineTo(W, y); } g.strokeStyle = pal.grid; g.lineWidth = 1; g.stroke(); }
    // the ground: a torn strip of paper
    for (const [lift, color, seed] of [[3, pal.scrapEdge, 5], [0, pal.scrap, 9]]) { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, ground + 3 - lift + 2 * rough(x + seed)); g.lineTo(W, H); g.closePath(); g.fillStyle = color; g.fill(); }
    if (!small) for (const v of ticks(0, (W - left) / k, 6)) { const [x] = P(v, 0); if (x < W - 50) { line(g, [[x, ground + 5], [x, ground + 12]], pal.onScrap, 1.5); text(g, `${+v.toPrecision(4)}${v ? '' : ' m'}`, x, ground + 30, pal.onScrap, 'center'); } }
    if (s.p.height > 0.05) { const [x, y] = P(0, s.p.height); g.fillStyle = pal.support; g.fillRect(x - 12, y + 8, 12, ground - y - 6); line(g, [[x - 14, y + 8], [x + 2, y + 8]], pal.ink, 2); }
    const path = (q, gap = 6) => q.x.map((x, i) => [...P(x, q.y[i]), i]).filter((_, i, a) => i % gap === 0 || i === a.length - 1);
    s.past.forEach((q, i) => { const last = i === s.past.length - 1; strip(g, path(q), { width: small ? 3.5 : last ? 6 : 4.5, fill: last ? pal.accent : i % 2 ? pal.second : pal.scrap, edge: last || i % 2 ? pal.scrapEdge : pal.onScrap, shadow: pal.shade, taper: false }); });
    if (s.plan && !s.done) line(g, s.plan.x.map((x, i) => P(x, s.plan.y[i])), small ? alpha(pal.ink, 0.5) : pal.inkMuted, 1.5, [2, 6]);
    if (!s.done) strip(g, [...path(s.now, 4), [...P(s.now.b[0], s.now.b[1]), 0]], { width: small ? 4 : 6, fill: pal.accent, edge: pal.scrapEdge, shadow: pal.shade });
    if (!small) {
      const shown = []; for (const q of [...s.past].reverse()) { const [x] = P(q.range, 0); if (shown.some((v) => Math.abs(v - x) < 26)) continue; shown.push(x); g.beginPath(); g.moveTo(x, ground); g.lineTo(x - 6, ground - 12); g.lineTo(x + 6, ground - 12); g.closePath(); g.fillStyle = pal.ink; g.fill(); if (shown.length < 4) tag(g, `${q.label}: ${fmt(q.range, 3)} m`, x - 60, ground - 40 - 28 * (shown.length - 1), W, H, pal.scrap, pal.onScrap); }
      if (s.best) { const a = (s.best.angle * Math.PI) / 180, [x, y] = P(0, s.p.height); line(g, [[x, y], [x + 74 * Math.cos(a), y - 74 * Math.sin(a)]], pal.secondText, 2, [6, 4]); if (!aim) tag(g, `best ${fmt(s.best.angle, 3)}°`, x + 80 * Math.cos(a), y - 80 * Math.sin(a) + 4, W, H, pal.bg, pal.ink); }
    }
    const [bx, by] = P(s.now.b[0], s.now.b[1]); ball(g, bx, by, Math.max(small ? 5 : 8, Math.min(18, (s.p.size / 200) * k)), pal.accent, pal.scrapEdge, pal.shadowInk);
    if (aim) { const [x, y] = P(0, s.p.height); line(g, [[x, y], [x + aim.dx, y - aim.dy]], pal.accentText, 3); dot(g, x + aim.dx, y - aim.dy, 5, pal.scrapEdge); tag(g, `${aim.speed} m/s at ${aim.angle}°`, x + aim.dx + 10, y - aim.dy - 34, W, H, pal.scrap, pal.onScrap); }
  },
};
