import { NX, H as CELL, WIDE, TALL, WALL_X, SOURCE_X, SCREEN_X, openings, cell } from '../engine/waves.js';
import { halftoneFor } from './halftone.js';
import { fitBox, line, rough, dot, text } from './pen.js';

export default {
  ratio: WIDE / TALL,
  hint: 'Tap the water for a drop, or draw across it. Choose Wall to draw something in the way.',
  key: 'Arrow keys move the cross, Enter drops.',
  tools: [{ id: 'drop', name: 'Drop' }, { id: 'wall', name: 'Wall' }],
  at: (W, H, s, px, py) => { const b = fitBox(W, H, WIDE / TALL), x = ((px - b.x) / b.w) * WIDE, y = ((py - b.y) / b.h) * TALL; return x > 0 && y > 0 && x < WIDE && y < TALL ? { x, y } : null; },
  tap: (lab, a, tool) => lab.act(tool === 'wall' ? 'wall' : 'drop', a), brush: 0.03,
  clear: { name: 'Remove Drawn Walls', when: (s) => s.drawn.length > 0, act: 'clear' },
  draw(g, W, H, s, { pal, small, scale = 1 }) {
    const b = fitBox(W, H, WIDE / TALL, small), k = b.w / WIDE, z = Math.min(1.5, scale), full = s.p.source === 'none' ? 0.45 : 1.2 * s.p.height, { u, o } = s, nx = Math.round(Math.min(NX / 2, Math.max(64, b.w / 6.6))), ny = Math.round((nx * TALL) / WIDE);
    // crests are filled pink dots, troughs are blue rings, still water is a speck
    const tone = halftoneFor(g.canvas, 'water', Math.round(b.w * z), Math.round(b.h * z), nx, ny, true);
    for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) { const [x, y] = tone.at(i, j), c = cell(x * WIDE, y * TALL); tone.size[q] = o[c] ? u[c] / full : NaN; }
    g.drawImage(tone.paint({ back: pal.surface, up: pal.accent, down: pal.s2, speck: pal.line, ring: 1.4 * z }), b.x, b.y, b.w, b.h);
    const gaps = openings(s.p), piece = (x, y0, y1, w) => { g.beginPath(); g.moveTo(x - w, y0); for (let y = y0; y <= y1; y += 14) g.lineTo(x + w + rough(y), Math.min(y, y1)); g.lineTo(x + w, y1); g.lineTo(x - w, y1); g.closePath(); g.fillStyle = pal.block; g.fill(); g.lineWidth = 1.5; g.strokeStyle = pal.scrapEdge; g.stroke(); };
    if (gaps) { const x = b.x + (WALL_X + CELL) * k, w = small ? 3 : 5, ys = [0, ...gaps.flat(), TALL].map((y) => b.y + y * k); for (let i = 0; i < ys.length; i += 2) { g.fillStyle = pal.shade; g.fillRect(x - w + 4, ys[i] + 4, 2 * w, Math.max(0, ys[i + 1] - ys[i] - 4)); piece(x, ys[i], ys[i + 1], w); } }
    for (const [x, y] of s.drawn) dot(g, b.x + (x / 100) * k, b.y + (y / 100) * k, 0.024 * k, pal.block);
    if (s.p.source === 'line') line(g, [[b.x + SOURCE_X * k, b.y + 4], [b.x + SOURCE_X * k, b.y + b.h - 4]], pal.ink, small ? 2 : 3);
    if (s.p.source === 'point') { dot(g, b.x + SOURCE_X * k, b.y + (TALL / 2) * k, small ? 4 : 7, pal.ink); }
    if (!small && gaps && s.p.source === 'line') { line(g, [[b.x + SCREEN_X * k, b.y], [b.x + SCREEN_X * k, b.y + b.h]], pal.ink, 1.5, [6, 4]); if (b.w > 460) { g.save(); g.translate(b.x + SCREEN_X * k + 18, b.y + b.h / 2); g.rotate(Math.PI / 2); g.fillStyle = pal.surface; g.fillRect(-100, -14, 200, 20); text(g, 'brightness taken here', 0, 0, pal.ink, 'center'); g.restore(); } }
    g.strokeStyle = pal.line; g.lineWidth = 1.5; g.strokeRect(b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5);
  },
};
