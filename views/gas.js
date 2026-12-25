import { BOX, TALL } from '../engine/gas.js';
import { fitBox, line, text, rough } from './pen.js';
import { fmt } from '../fmt.js';

const ratio = (BOX + 3.4) / (TALL + 2.4), box = (W, H) => { const b = fitBox(W, H, ratio); return { ...b, k: b.w / (BOX + 3.4), x0: b.x + (1.2 * b.w) / (BOX + 3.4), y0: b.y + (1.2 * b.w) / (BOX + 3.4) }; };
export default {
  ratio,
  hint: 'Drag the piston. Pink atoms began on the left, light ones on the right.',
  at(W, H, s, px) { const b = box(W, H); return { x: (px - b.x0) / b.k }; },
  /** Any drag moves the piston to the finger. */
  pull(lab, a, b) { lab.set({ width: Math.round(Math.min(40, Math.max(14, b.x)) * 2) / 2 }); return null; },
  draw(g, W, H, s, { pal, small }) {
    const { k, x0, y0 } = box(W, H), r = Math.max(small ? 1.8 : 2.2, (s.p.size / 2) * k), h = TALL * k, right = x0 + s.wall * k, end = x0 + BOX * k;
    g.fillStyle = pal.surface; g.fillRect(x0, y0, BOX * k, h);
    const middle = s.p.start === 'half' ? BOX / 4 : BOX / 2;
    for (const [side, color] of [[false, pal.scrapEdge], [true, pal.accent]]) {   // light first, pink over it
      g.beginPath(); for (let i = 0; i < s.n; i++) if (s.half[i] < middle === side) { const x = x0 + s.x[i] * k, y = y0 + h - s.y[i] * k; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); }
      g.fillStyle = color; g.fill(); if (!side && pal.id === 'paper') { g.strokeStyle = pal.ink; g.lineWidth = 1; g.setLineDash([]); g.stroke(); }
    }
    // the piston: a cut piece of paper on a rod
    const w = Math.max(6, 0.9 * k); g.fillStyle = pal.bg; g.fillRect(right, y0, end - right + 2, h);
    g.fillStyle = pal.shade; g.fillRect(right + 4, y0 + 5, w, h - 2); g.beginPath(); g.moveTo(right, y0 + 1); for (let y = 0; y <= h; y += 16) g.lineTo(right + w + 1.5 * rough(y), y0 + Math.min(y, h - 1)); g.lineTo(right, y0 + h - 1); g.closePath(); g.fillStyle = pal.block; g.fill();
    line(g, [[right + w, y0 + h / 2], [x0 + (BOX + 2) * k, y0 + h / 2]], pal.block, Math.max(3, 0.4 * k));
    if (!small) for (const q of [-1, 0, 1]) line(g, [[right + w * 0.3, y0 + h / 2 + q * 7], [right + w * 0.7, y0 + h / 2 + q * 7]], pal.id === 'paper' ? pal.scrap : pal.onScrap, 1.5);
    line(g, [[end + 2, y0], [x0, y0], [x0, y0 + h], [end + 2, y0 + h]], pal.ink, small ? 2 : 3);
    if (!small && end - right > 90) text(g, `${fmt(s.wall, 3)} nm`, right + w + 14, y0 + h / 2 - 14, pal.ink);
  },
};
