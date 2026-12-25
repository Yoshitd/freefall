// Drawing in the Cutaway look: cut paper strips, halftone, hard edges. Every colour comes from the theme tokens.
export const FONT = '600 14px "IBM Plex Mono", ui-monospace, monospace';
const NAMES = ['bg', 'surface', 'line', 'grid', 'ink', 'ink-muted', 'accent', 'on-accent', 'accent-deep', 'accent-text', 'second', 'second-text', 'support', 'good-text', 'warn-text', 'scrap', 'scrap-edge', 'on-scrap', 'shadow-ink', 's1', 's2', 's3', 's4'];

/** Theme colours by token name in camel case, as strings a canvas takes. id changes with the theme. */
export function palette(node = document.body) {
  const css = getComputedStyle(node), out = { id: node.dataset?.theme ?? '' };
  for (const n of NAMES) out[n.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = css.getPropertyValue(`--${n}`).trim();
  // on light paper an ink shadow would outweigh a thin strip, and cream pieces would vanish
  const light = out.id === 'paper'; return Object.assign(out, { shade: light ? out.line : out.shadowInk, block: light ? out.inkMuted : out.scrap, casing: light ? out.scrapEdge : out.shadowInk });
}
const rgb = (hex) => { const h = hex.slice(1), full = h.length === 3 ? [...h].map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)); };
export const alpha = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
export function mix(a, b, t) { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`; }
export const mixRgb = (a, b, t) => { const p = rgb(a), q = rgb(b); return p.map((v, i) => Math.round(v + (q[i] - v) * t)); };
/** A fixed number in -1..1 for a place in a strip, so cut edges do not shimmer. */
export const rough = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };

export function line(g, pts, color, width, dash) { g.beginPath(); for (let i = 0; i < pts.length; i++) (i ? g.lineTo : g.moveTo).call(g, pts[i][0], pts[i][1]); g.strokeStyle = color; g.lineWidth = width; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash ?? []); g.stroke(); g.setLineDash([]); }
export function dot(g, x, y, r, color) { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fillStyle = color; g.fill(); }
export function text(g, s, x, y, color, align = 'left', base = 'alphabetic') { g.font = FONT; g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.fillText(s, x, y); }
/** Text on its own small piece of paper, kept inside the picture. */
export function tag(g, s, x, y, W, H, back, ink) {
  g.font = FONT; const w = g.measureText(s).width + 14, X = Math.max(4, Math.min(W - w - 4, x)), Y = Math.max(4, Math.min(H - 28, y));
  g.fillStyle = back; g.fillRect(X, Y, w, 24); text(g, s, X + 7, Y + 17, ink);
}

/**
 * A strip cut from paper along points [x, y, key]; key stays with a point, so its rough edge does too.
 * width is the full width at the end; taper lets the start run out to nothing.
 */
export function strip(g, pts, { width, fill, edge, shadow, taper = true, cut = 0.22 }) {
  const n = pts.length; if (n < 2) return;
  const side = (extra, dx, dy) => {
    g.beginPath();
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
      const i = pass ? n - 1 - k : k, [x, y, key] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
      const w = ((taper ? 0.12 + 0.88 * (i / (n - 1)) : 1) * width * (1 + cut * rough(key * 2 + pass))) / 2 + extra, s = pass ? -1 : 1;
      (pass || k ? g.lineTo : g.moveTo).call(g, x + dx - ty * w * s, y + dy + tx * w * s);
    }
    g.closePath();
  };
  if (shadow) { side(1.5, 2.5, 3); g.fillStyle = shadow; g.fill(); }
  if (edge) { side(1.5, 0, 0); g.fillStyle = edge; g.fill(); }
  side(0, 0, 0); g.fillStyle = fill; g.fill();
}
/** The points of a ring buffer {x, y, at, len}, oldest first, through `to`, every `gap`-th slot kept. */
export function ringPoints(q, to, gap, last) {
  const N = q.x.length, out = []; for (let i = 0; i < q.len; i++) { const k = (q.at - q.len + i + N) % N; if (k % gap === 0) { const [x, y] = to(q.x[k], q.y[k]); out.push([x, y, k]); } }
  if (last) out.push([...last, 0]); return out;
}

/** A disc cut from paper with halftone shade on its lower right. */
export function ball(g, x, y, r, fill, edge, ink) {
  dot(g, x, y, r + Math.min(3, 1 + r * 0.12), edge); dot(g, x, y, r, fill);
  if (r < 7) return;
  const step = Math.max(3.2, r / 5); g.save(); g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.clip(); g.beginPath();
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const dx = (i + (j & 1 ? 0.5 : 0)) * step, dy = j * step * 0.87, t = (dx + dy) / (1.42 * r); if (Math.hypot(dx, dy) > r + step || t < -0.15) continue;
    const s = step * 0.62 * Math.min(1, t + 0.15); g.moveTo(x + dx + s, y + dy); g.arc(x + dx, y + dy, s, 0, 2 * Math.PI);
  }
  g.fillStyle = ink; g.fill(); g.restore();
}
/** The biggest box of the given shape that fits, centred. With cover it fills everything and hangs over instead. */
export function fitBox(W, H, ratio, cover) { const w = (cover ? Math.max : Math.min)(W, H * ratio), h = w / ratio; return { x: (W - w) / 2, y: (H - h) / 2, w, h }; }

const kept = new WeakMap();
/** A picture drawn once and reused until key changes. `owner` ties it to one canvas. */
export function once(owner, name, key, w, h, scale, paint) {
  let all = kept.get(owner); if (!all) kept.set(owner, all = {});
  if (all[name]?.key !== key) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale)); const q = c.getContext('2d'); q.scale(scale, scale); paint(q, c); all[name] = { key, c }; }
  return all[name].c;
}

/** Series identity: a colour, a dash and a shape, always together, so that colour is never the only sign. */
export const SERIES = [{ color: 's1', dash: null, shape: 'disc' }, { color: 's2', dash: [8, 4], shape: 'square' }, { color: 's3', dash: [2, 4], shape: 'triangle' }, { color: 's4', dash: [10, 4, 2, 4], shape: 'diamond' }];
export function mark(g, shape, x, y, r, color, around) {
  g.beginPath();
  if (shape === 'disc') g.arc(x, y, r, 0, 2 * Math.PI); else for (const [a, b] of { square: [[-0.88, -0.88], [0.88, -0.88], [0.88, 0.88], [-0.88, 0.88]], triangle: [[0, -1.15], [1.05, 0.8], [-1.05, 0.8]], diamond: [[0, -1.25], [1.1, 0], [0, 1.25], [-1.1, 0]] }[shape]) g.lineTo(x + a * r, y + b * r);
  g.closePath(); if (around) { g.strokeStyle = around; g.lineWidth = 4; g.setLineDash([]); g.lineJoin = 'miter'; g.stroke(); } g.fillStyle = color; g.fill();
}
