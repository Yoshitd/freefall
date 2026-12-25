// The app icon: an apple falling along a pink parabola.
import { drawApple } from './apple.js';
export function drawIcon(g, size) {
  const BG = '#0b1026', INK = '#04060f', PINK = '#ff5fa2', CREAM = '#eadfc8', EDGE = '#fffaf0', LINE = '#6d7bc0', GREEN = '#1fcf82';
  g.scale(size / 256, size / 256); g.fillStyle = BG; g.beginPath(); g.roundRect(20, 20, 216, 216, 48); g.fill(); g.save(); g.clip();
  g.fillStyle = LINE; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const r = Math.max(0, 5.5 - 0.75 * (j + i * 0.35)); if (r) { g.beginPath(); g.arc(34 + i * 24 + (j % 2) * 12, 34 + j * 21, r, 0, 7); g.fill(); } }
  const arc = (dx, dy, w, c) => { g.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) g.lineTo(38 + 170 * t + dx, 212 - 4 * 156 * t * (1 - t * 0.88) * 0.94 + dy); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  arc(5, 7, 26, INK); arc(0, 0, 26, EDGE); arc(0, 0, 17, PINK);
  g.translate(150, 110); g.rotate(0.3); g.scale(0.88, 0.88); drawApple(g, { body: CREAM, edge: EDGE, ink: INK, leaf: GREEN }); g.restore();
}
