// Points in the plane turned into noise and back. The data is a mixture of round Gaussians, so the score is known exactly at every noise level.
import { makeRng } from './rng.js';

const TAU = 2 * Math.PI, ring = (n, R, turn = 0) => Array.from({ length: n }, (_, i) => [R * Math.cos(turn + (TAU * i) / n), R * Math.sin(turn + (TAU * i) / n), 1]);
/** Centres [x, y, weight] and the spread of each cloud. */
export const SHAPES = {
  ring: { name: 'Ring of eight', sd: 0.12, at: ring(8, 1.6) },
  uneven: { name: 'Big cloud, small cloud', sd: 0.28, at: [[-0.9, -0.3, 4], [1.5, 0.9, 1]] },
  spiral: { name: 'Spiral', sd: 0.08, at: Array.from({ length: 26 }, (_, i) => { const q = (i + 2) / 27, a = q * 3.4 * Math.PI; return [1.9 * q * Math.cos(a), 1.9 * q * Math.sin(a), q]; }) },
  smile: { name: 'Smile', sd: 0.09, at: [[-0.7, 0.75, 2], [0.7, 0.75, 2], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.12 + (0.76 * i) / 12); return [1.35 * Math.cos(a), 0.2 + 1.35 * Math.sin(a), 1]; })] },
  grid: { name: 'Grid of nine', sd: 0.1, at: [-1.4, 0, 1.4].flatMap((x) => [-1.4, 0, 1.4].map((y) => [x, y, 1])) },
};
const T = 1000;
/** How much of the data is left at noise level k of 0..1000 (alpha-bar), for the two usual schedules. */
export const SCHEDULES = {
  linear: { name: 'Linear', keep: (() => { const a = new Float64Array(T + 1); a[0] = 1; for (let k = 1; k <= T; k++) a[k] = a[k - 1] * (1 - (1e-4 + ((0.02 - 1e-4) * (k - 1)) / (T - 1))); return a; })() },
  cosine: { name: 'Cosine', keep: (() => { const f = (k) => Math.cos(((k / T + 0.008) / 1.008) * (Math.PI / 2)) ** 2, a = new Float64Array(T + 1); a[0] = 1; for (let k = 1; k <= T; k++) a[k] = a[k - 1] * Math.max(0.001, f(k) / f(k - 1)); return a; })() },
};

function mixture(id) { const m = SHAPES[id], all = m.at.reduce((s, c) => s + c[2], 0); return { sd: m.sd, at: m.at.map(([x, y, w]) => [x, y, w / all]) }; }
export function draw(mix, rng) { let u = rng.next(), c = 0; while (c < mix.at.length - 1 && (u -= mix.at[c][2]) > 0) c++; return [mix.at[c][0] + mix.sd * rng.normal(), mix.at[c][1] + mix.sd * rng.normal()]; }
/** Slope of the log density of the noised data at (x, y), where the share `keep` of the data's variance is left. */
export function score(mix, keep, x, y) {
  const root = Math.sqrt(keep), v = keep * mix.sd ** 2 + 1 - keep; let top = -Infinity, sum = 0, gx = 0, gy = 0;
  for (const [mx, my] of mix.at) top = Math.max(top, -((x - root * mx) ** 2 + (y - root * my) ** 2) / (2 * v));
  for (const [mx, my, w] of mix.at) { const dx = root * mx - x, dy = root * my - y, q = w * Math.exp(-(dx * dx + dy * dy) / (2 * v) - top); sum += q; gx += q * dx; gy += q * dy; }
  return [gx / (sum * v), gy / (sum * v)];
}
/** Noise levels visited: 1000 down to 0 in n moves. */
export const levels = (n) => Array.from({ length: n + 1 }, (_, i) => Math.round(T * (1 - i / n)));

/** One move from noise level a (share kept) to the lower level b. fresh = 0 is DDIM, 1 is DDPM. */
export function denoise(mix, x, y, a, b, fresh, rng) {
  const [sx, sy] = score(mix, a, x, y), ea = Math.sqrt(1 - a), ex = -ea * sx, ey = -ea * sy;      // the noise a trained network would guess
  const x0 = (x - ea * ex) / Math.sqrt(a), y0 = (y - ea * ey) / Math.sqrt(a);                      // the clean point that implies
  const sd = fresh * Math.sqrt(((1 - b) / (1 - a)) * (1 - a / b)), dir = Math.sqrt(Math.max(0, 1 - b - sd * sd)), rb = Math.sqrt(b);
  return [rb * x0 + dir * ex + (sd ? sd * rng.normal() : 0), rb * y0 + dir * ey + (sd ? sd * rng.normal() : 0)];
}
/** Mean and spread (root of the average squared distance from the mean, per axis). */
export function shapeOf(xs, ys) { const n = xs.length; let mx = 0, my = 0, v = 0; for (let i = 0; i < n; i++) { mx += xs[i] / n; my += ys[i] / n; } for (let i = 0; i < n; i++) v += (xs[i] - mx) ** 2 + (ys[i] - my) ** 2; return { mx, my, sd: Math.sqrt(v / (2 * n)) }; }
export function trueShape(mix) { let mx = 0, my = 0, v = 0; for (const [x, y, w] of mix.at) { mx += w * x; my += w * y; } for (const [x, y, w] of mix.at) v += w * ((x - mx) ** 2 + (y - my) ** 2); const tidy = (m) => (Math.abs(m) < 1e-12 ? 0 : m); return { mx: tidy(mx), my: tidy(my), sd: Math.sqrt(v / 2 + mix.sd ** 2) }; }
/** Average distance points must move to turn one cloud into the other, looked at from 24 sides (sliced Wasserstein). Same sizes. */
export function apart(ax, ay, bx, by) {
  const n = ax.length, a = new Float64Array(n), b = new Float64Array(n); let sum = 0;
  for (let k = 0; k < 24; k++) { const c = Math.cos((Math.PI * k) / 24), s = Math.sin((Math.PI * k) / 24); for (let i = 0; i < n; i++) { a[i] = c * ax[i] + s * ay[i]; b[i] = c * bx[i] + s * by[i]; } a.sort(); b.sort(); for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]); }
  return sum / (24 * n);
}

const fill = (n, f) => { const x = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) [x[i], y[i]] = f(); return { x, y }; };

export default {
  id: 'diffusion', name: 'Diffusion', clock: 'moves', first: (p) => 2 * p.moves, fresh: true, dt: () => 1, rate: (p) => p.moves / 5,   // a way out or back takes about five seconds
  params: [
    { id: 'shape', name: 'Data', def: 'ring', restart: true, options: Object.entries(SHAPES).map(([id, s]) => ({ id, name: s.name })) }, { id: 'sampler', name: 'Way back', def: 'ddpm', restart: true, options: [{ id: 'ddpm', name: 'DDPM, fresh noise each move' }, { id: 'ddim', name: 'DDIM, no new noise' }] },
    { id: 'moves', name: 'Moves each way', min: 2, max: 250, step: 1, def: 60, restart: true }, { id: 'points', name: 'Points', min: 100, max: 2000, step: 100, def: 800, restart: true },
    { id: 'schedule', name: 'How noise is added', def: 'linear', restart: true, options: Object.entries(SCHEDULES).map(([id, s]) => ({ id, name: s.name })) },
    { id: 'arrows', name: 'Show the score', flag: true, def: true, help: 'Arrows point the way the points are pulled at this noise level.' },
  ],
  presets: [
    { id: 'ring', name: 'Ring Of Eight', params: {} }, { id: 'spiral', name: 'Spiral', params: { shape: 'spiral', moves: 100 } }, { id: 'smile', name: 'Smile', params: { shape: 'smile', points: 1200 } }, { id: 'few', name: 'Only Eight Moves', params: { moves: 8 } },
    { id: 'ddim', name: 'Eight Moves, DDIM', params: { moves: 8, sampler: 'ddim' } }, { id: 'uneven', name: 'Uneven Clouds', params: { shape: 'uneven' } },
  ],
  fix(p) { p.moves = Math.round(p.moves); p.points = Math.round(p.points); return []; },
  init(p, seed) {
    const rng = makeRng(seed), mix = mixture(p.shape), real = fill(p.points, () => draw(mix, rng));
    const s = { p, t: 0, rng, mix, keepAt: SCHEDULES[p.schedule].keep, levels: levels(p.moves), real, x: Float64Array.from(real.x), y: Float64Array.from(real.y), way: 'out', at: p.moves, done: false, off: null };
    s.floor = (() => { const other = fill(p.points, () => draw(mix, rng)); return apart(real.x, real.y, other.x, other.y); })();
    return s;
  },
  tune(s, p) { s.p = p; },
  step(s) {
    const { rng, x, y, keepAt, levels: L } = s; s.t++;
    if (s.way === 'out') {   // one exact stretch of the forward process: shrink, then add noise
      const a = keepAt[L[s.at]], b = keepAt[L[s.at - 1]], f = Math.sqrt(b / a), sd = Math.sqrt(1 - b / a);
      for (let i = 0; i < x.length; i++) { x[i] = f * x[i] + sd * rng.normal(); y[i] = f * y[i] + sd * rng.normal(); }
      if (--s.at === 0) { s.way = 'back'; for (let i = 0; i < x.length; i++) { x[i] = rng.normal(); y[i] = rng.normal(); } }   // the way back starts from new noise that has never seen the data
      return;
    }
    const a = keepAt[L[s.at]], b = keepAt[L[s.at + 1]], fresh = s.p.sampler === 'ddpm' ? 1 : 0;
    for (let i = 0; i < x.length; i++) [x[i], y[i]] = denoise(s.mix, x[i], y[i], a, b, fresh, rng);
    if (++s.at === s.p.moves) { s.done = true; s.off = apart(x, y, s.real.x, s.real.y); }
  },
  /** Share of the data's variance still present now. */
  keepNow: (s) => s.keepAt[s.levels[s.at]],
  measure(s) {
    const a = this.keepNow(s), now = shapeOf(s.x, s.y), goal = trueShape(s.mix), v = a * goal.sd ** 2 + 1 - a; let near = 0;
    if (a > 0.5) { const r2 = (3 * s.mix.sd) ** 2; for (let i = 0; i < s.x.length; i++) if (s.mix.at.some(([mx, my]) => (s.x[i] - mx) ** 2 + (s.y[i] - my) ** 2 < r2)) near++; }
    return { t: s.t, kept: 100 * a, noise: 100 * Math.sqrt(1 - a), spread: now.sd, goal: Math.sqrt(v), mx: now.mx, my: now.my, goalX: Math.sqrt(a) * goal.mx, goalY: Math.sqrt(a) * goal.my, near: s.done ? (100 * near) / s.x.length : null, off: s.off, floor: s.floor };
  },
  measures: [
    { id: 'noise', name: 'Noise level', unit: '%', digits: 3 }, { id: 'spread', name: 'Spread of the points', digits: 4 }, { id: 'goal', name: 'Spread they should have here', digits: 4 }, { id: 'mx', name: 'Middle, across', digits: 3 }, { id: 'goalX', name: 'It should be', digits: 3 },
    { id: 'near', name: 'Landed on the data', unit: '%', digits: 3 }, { id: 'off', name: 'Distance from the real data', digits: 3 }, { id: 'floor', name: 'Same, between two real sets', digits: 3 },
  ],
  charts: [{ id: 'spread', name: 'Spread of the points', least: 0.2, series: [{ id: 'spread', name: 'Points' }, { id: 'goal', name: 'Exact' }] }, { id: 'noise', name: 'Noise level', unit: '%', least: 20, series: [{ id: 'noise', name: 'Noise' }] }],
  note: (s) => (s.way === 'out' ? 'Adding noise.' : s.done ? 'Back from pure noise. Run starts again with new noise.' : 'Coming back from pure noise.'),
};
