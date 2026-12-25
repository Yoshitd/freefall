// A field of values as halftone, worked out pixel by pixel: one dot per value, its size is the amount.
// Above zero it is a filled dot, below zero a ring, so the sign never rests on colour alone.
const hexes = new Map();
const bytes = (c) => { if (!hexes.has(c)) hexes.set(c, c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number)); return hexes.get(c); };
const STEPS = 16, NEAR = 32;   // shades from back to front; distances from a dot's middle told apart
/** Colours from back to front in even steps, as pixels. */
function ramp(back, front) { const a = bytes(back), b = bytes(front); return Uint32Array.from({ length: STEPS + 1 }, (_, k) => { const [r, g, l] = a.map((v, i) => Math.round(v + ((b[i] - v) * k) / STEPS)); return ((255 << 24) | (l << 16) | (g << 8) | r) >>> 0; }); }

/** nx by ny dots on a w by h pixel picture; every second row moves half a step when shift is set. */
export function makeHalftone(w, h, nx, ny, shift) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d'), img = g.createImageData(w, h), px = new Uint32Array(img.data.buffer);
  const sx = w / nx, sy = h / ny, slot = new Uint32Array(w * h), size = new Float32Array(nx * ny), lut = new Uint32Array(nx * ny * NEAR), step = Math.min(sx, sy), reach = Math.hypot(sx * (shift ? 1 : 0.5), sy / 2) / (NEAR - 1);
  for (let y = 0, k = 0; y < h; y++) { const j = Math.min(ny - 1, Math.floor(y / sy)), off = shift && j & 1 ? 0.5 : 0, cy = (j + 0.5) * sy; for (let x = 0; x < w; x++, k++) { const i = Math.max(0, Math.min(nx - 1, Math.floor(x / sx - off))); slot[k] = (j * nx + i) * NEAR + Math.min(NEAR - 1, Math.round(Math.hypot(x + 0.5 - (i + 0.5 + off) * sx, y + 0.5 - cy) / reach)); } }
  return {
    canvas, nx, ny, size,
    /** Where dot (i, j) sits, as shares of the picture. */
    at: (i, j) => [(i + 0.5 + (shift && j & 1 ? 0.5 : 0)) / nx, (j + 0.5) / ny],
    /** Fill `size` with -1..1 first; NaN leaves a dot out, and 0 shows as a speck when `speck` is a colour. */
    paint({ back, up, down, speck, ring = 1.4 }) {
      const hi = ramp(back, up), lo = ramp(back, down), sp = ramp(back, speck ?? back), most = step * 0.62, half = ring / 2, shade = (c) => (c <= 0 ? 0 : c >= 1 ? STEPS : (c * STEPS) | 0);
      // each dot's shades by distance first, then every pixel is one look-up
      for (let q = 0, n = 0; q < size.length; q++) {
        const v = size[q], r = most * Math.sqrt(Math.min(1, Math.abs(v))), rim = Math.max(half, r * 0.85 - half);
        for (let e = 0; e < NEAR; e++, n++) { const d = e * reach; lut[n] = v !== v ? hi[0] : r < 0.75 ? sp[shade(1.2 - d)] : v > 0 ? hi[shade(r - d + 0.5)] : lo[shade(half - Math.abs(d - rim) + 0.5)]; }
      }
      for (let k = 0; k < px.length; k++) px[k] = lut[slot[k]];
      g.putImageData(img, 0, 0); return canvas;
    },
  };
}
const kept = new WeakMap();
/** One halftone per canvas and name, made again only when its size changes. */
export function halftoneFor(owner, name, w, h, nx, ny, shift) {
  let all = kept.get(owner); if (!all) kept.set(owner, all = {}); const key = `${w} ${h} ${nx} ${ny}`;
  if (all[name]?.key !== key) all[name] = { key, tone: makeHalftone(w, h, nx, ny, shift) }; return all[name].tone;
}
