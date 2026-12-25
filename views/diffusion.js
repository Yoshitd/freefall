import { score } from '../engine/diffusion.js';
import { line, dot, text, alpha } from './pen.js';

const SPAN = 2.9;
export default {
  hint: 'Light points are being noised. Pink points are on the way back.',
  draw(g, W, H, s, { pal, small }) {
    const foot = small ? 0 : 44, k = Math.min(W, H - foot) / 2 / SPAN, cx = W / 2, cy = (H - foot) / 2, P = (x, y) => [cx + x * k, cy - y * k], a = s.keepAt[s.levels[s.at]], wide = W / 2 / k;
    // the data itself: rings at two spreads around each cloud
    if (!small) { g.beginPath(); for (const [x, y] of s.mix.at) { const [X, Y] = P(x, y); g.moveTo(X + 2 * s.mix.sd * k, Y); g.arc(X, Y, 2 * s.mix.sd * k, 0, 6.2832); } g.strokeStyle = pal.line; g.lineWidth = 1.2; g.setLineDash([]); g.stroke(); }
    if (s.p.arrows && a < 0.9999) {
      const step = small ? 0.72 : 0.46, noise = Math.sqrt(1 - a); g.beginPath();   // arrows are the score times the noise level: the direction and size of one full correction
      for (let y = -SPAN + step / 2; y < SPAN; y += step) for (let x = -Math.floor(wide / step) * step; x <= wide; x += step) {
        const [gx, gy] = score(s.mix, a, x, y), v = Math.hypot(gx, gy) * noise, L = (step * k * 0.78 * v) / (v + 1.2); if (!(L > 1.5)) continue;
        const ux = gx / Math.hypot(gx, gy), uy = -gy / Math.hypot(gx, gy), [X, Y] = P(x, y), ex = X + ux * L, ey = Y + uy * L, h = Math.min(5, L * 0.4);
        g.moveTo(X, Y); g.lineTo(ex, ey); g.moveTo(ex - h * (ux + uy * 0.6), ey - h * (uy - ux * 0.6)); g.lineTo(ex, ey); g.lineTo(ex - h * (ux - uy * 0.6), ey - h * (uy + ux * 0.6));
      }
      g.strokeStyle = pal.s2; g.lineWidth = small ? 1 : 1.3; g.setLineDash([]); g.lineCap = 'round'; g.stroke();
    }
    const back = s.way === 'back', r = small ? 1.5 : Math.max(1.2, Math.min(3, 0.028 * k)), put = (size, dx, color) => { g.beginPath(); for (let i = 0; i < s.x.length; i++) { const [x, y] = P(s.x[i], s.y[i]); g.moveTo(x + dx + size, y + dx); g.arc(x + dx, y + dx, size, 0, 6.2832); } g.fillStyle = color; g.fill(); };
    put(r + (small ? 0.4 : 0.9), small ? 0.4 : 0.8, alpha(pal.shadowInk, pal.id === 'paper' ? 0.9 : 0.8)); put(r, 0, back ? pal.accent : pal.scrapEdge);
    if (small) return;
    // the way out and back as one line: where we are, and how much noise there is
    g.fillStyle = pal.bg; g.fillRect(0, H - foot - 8, W, foot + 8); const x0 = 24, x1 = W - 24, y = H - 22, n = s.p.moves, at = (back ? n + s.at : n - s.at) / (2 * n); line(g, [[x0, y], [x1, y]], pal.line, 2); line(g, [[x0, y], [x0 + (x1 - x0) * at, y]], back ? pal.accent : pal.ink, 5);
    for (const q of [0, 0.5, 1]) line(g, [[x0 + (x1 - x0) * q, y - 7], [x0 + (x1 - x0) * q, y + 7]], pal.ink, 2); dot(g, x0 + (x1 - x0) * at, y, 8, pal.scrapEdge); dot(g, x0 + (x1 - x0) * at, y, 5.5, back ? pal.accent : pal.second);
    text(g, 'data', x0, y - 14, pal.ink); text(g, 'pure noise', (x0 + x1) / 2, y - 14, pal.ink, 'center'); text(g, W < 460 ? 'back' : 'new points', x1, y - 14, pal.ink, 'right');
  },
};
