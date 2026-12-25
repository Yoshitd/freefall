// The falling apple, cut from paper, on a 100 by 100 field. One drawing for the first page and for the icon.
import { svg } from './ui.js';
const BODY = 'M50 31C41 20 13 20 11 51C10 79 31 97 42 94C46 93 47 91 50 91C53 91 54 93 58 94C69 97 90 79 89 51C87 20 59 20 50 31Z', STEM = 'M50 33C49 23 51 14 56 8', LEAF = 'M54 21C58 7 73 3 87 7C82 21 69 28 54 21Z';
/** Halftone shade, larger towards the lower right: [x, y, r]. */
const DOTS = Array.from({ length: 12 * 12 }, (_, k) => { const j = Math.floor(k / 12), x = 14 + (k % 12) * 7 + (j % 2) * 3.5, y = 26 + j * 6.1, t = (x - 50 + y - 58) / 60; return [x, y, 3 * Math.min(1, t)]; }).filter(([x, y, r]) => r > 0.5 && Math.hypot((x - 50) / 36, (y - 57) / 34) < 1);

/** As part of a drawing on the page; colours come from classes. */
export const appleSvg = (transform) => svg('g', { transform, class: 'apple' }, svg('g', { class: 'apple-under' }, svg('path', { d: BODY }), svg('path', { d: LEAF })), svg('g', { class: 'apple-edge' }, svg('path', { d: BODY }), svg('path', { d: STEM }), svg('path', { d: LEAF })),
  svg('path', { d: BODY, class: 'apple-body' }), ...DOTS.map(([cx, cy, r]) => svg('circle', { cx, cy, r, class: 'apple-ink' })), svg('path', { d: STEM, class: 'apple-stem' }), svg('path', { d: LEAF, class: 'apple-leaf' }));

export function drawApple(g, { body, edge, ink, leaf }) {
  const [b, s, l] = [BODY, STEM, LEAF].map((d) => new Path2D(d)); g.lineJoin = g.lineCap = 'round';
  g.save(); g.translate(5, 6); g.fillStyle = g.strokeStyle = ink; g.lineWidth = 9; for (const p of [b, l]) { g.stroke(p); g.fill(p); } g.restore();
  g.strokeStyle = edge; g.lineWidth = 9; for (const p of [b, l]) g.stroke(p); g.lineWidth = 14; g.stroke(s);
  g.fillStyle = body; g.fill(b); g.fillStyle = ink; for (const [x, y, r] of DOTS) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.strokeStyle = ink; g.lineWidth = 6; g.stroke(s); g.fillStyle = leaf; g.fill(l);
}
