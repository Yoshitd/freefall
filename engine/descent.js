// Four optimisers going down the same surface from the same place, with the same noise.
import { makeRng } from './rng.js';
import { OPTIMISERS, memory, optimise } from './optim.js';

const pits = 5, TAU = 2 * Math.PI;
/** f and its slope [fx, fy]; box is what the map shows; low is the least value; at the lowest points. */
export const SURFACES = {
  bowl: { name: 'Bowl', box: [-3, 3, -3, 3], start: [-2.4, 2.2], low: 0, at: [[0, 0]], f: (x, y) => 0.5 * (x * x + 2 * y * y), g: (x, y) => [x, 2 * y], sets: { lr: 0.08, lrA: 0.08 } },
  valley: { name: 'Narrow valley', box: [-3, 3, -3, 3], start: [-2.6, 1.4], low: 0, at: [[0, 0]], f: (x, y) => 0.5 * (x * x + 40 * y * y), g: (x, y) => [x, 40 * y], sets: { lr: 0.045, lrA: 0.05 } },
  rosenbrock: { name: 'Bent valley (Rosenbrock)', box: [-2, 2, -1, 3], start: [-1.5, 2.4], low: 0, at: [[1, 1]], f: (x, y) => (1 - x) ** 2 + 100 * (y - x * x) ** 2, g: (x, y) => [-2 * (1 - x) - 400 * x * (y - x * x), 200 * (y - x * x)], sets: { lr: 0.0004, lrA: 0.02 } },
  pits: { name: 'Many pits', box: [-3, 3, -3, 3], start: [-2.45, 2.35], low: 0, at: [[0, 0]], f: (x, y) => x * x + y * y + pits * (2 - Math.cos(TAU * x) - Math.cos(TAU * y)) / 2, g: (x, y) => [2 * x + (pits * TAU * Math.sin(TAU * x)) / 2, 2 * y + (pits * TAU * Math.sin(TAU * y)) / 2], sets: { lr: 0.01, lrA: 0.08 } },
  saddle: { name: 'Saddle', box: [-2.4, 2.4, -2.4, 2.4], start: [-2, 0.001], low: -1, at: [[0, Math.SQRT2], [0, -Math.SQRT2]], f: (x, y) => x * x - y * y + y ** 4 / 4, g: (x, y) => [2 * x, -2 * y + y ** 3], sets: { lr: 0.03, lrA: 0.03 } },
};
export const RUNNERS = Object.keys(OPTIMISERS);
const PATH = 1500, FAR = 1e4;

const descent = {
  id: 'descent', name: 'Descent', clock: 'steps', first: () => 50, fresh: true, dt: () => 1, rate: () => 30,
  params: [
    { id: 'surface', name: 'Surface', def: 'valley', restart: true, forgets: true, options: Object.entries(SURFACES).map(([id, s]) => ({ id, name: s.name, sets: s.sets })), help: 'Choosing one also sets step sizes that suit it.' },
    { id: 'lr', name: 'Step size, SGD and Momentum', min: 1e-5, max: 1, step: 1e-5, def: 0.045, log: true, restart: true }, { id: 'lrA', name: 'Step size, RMSProp and Adam', min: 1e-4, max: 1, step: 1e-4, def: 0.05, log: true, restart: true },
    { id: 'hold', name: 'Momentum kept', min: 0, max: 0.99, step: 0.01, def: 0.9, restart: true, help: 'The share of the last move carried into the next, in Momentum and Adam.' },
    { id: 'noise', name: 'Noise in the slope', min: 0, max: 10, step: 0.05, def: 0, help: 'Random error added to each slope, the same for all four, as small batches of data do.' },
    { id: 'limit', name: 'Stop after', unit: 'steps', min: 50, max: 5000, step: 50, def: 600 },
  ],
  presets: Object.entries(SURFACES).map(([id, s]) => ({ id, name: { rosenbrock: 'Bent Valley', valley: 'Narrow Valley', pits: 'Many Pits' }[id] ?? s.name, params: { surface: id, ...(id === 'rosenbrock' ? { limit: 3000 } : {}) } })),
  extra: { name: 'from', cols: 2, max: 1, lo: [-3, -3], hi: [3, 3] },
  init(p, seed, extra) {
    const surface = SURFACES[p.surface], from = extra?.[0] ?? surface.start;
    const s = { p, seed, t: 0, surface, from: extra ? from : null, rng: makeRng(seed), done: false, runners: RUNNERS.map((id) => ({ id, name: OPTIMISERS[id].name, w: Float64Array.from(from), g: new Float64Array(2), mem: memory(2), path: [...from], lost: false })) };
    return s;
  },
  tune(s, p) { s.p = p; s.done = s.t >= p.limit; },
  step(s) {
    const { p, surface } = s, nx = p.noise * s.rng.normal(), ny = p.noise * s.rng.normal();
    for (const r of s.runners) {
      if (r.lost) continue;
      const [gx, gy] = surface.g(r.w[0], r.w[1]); r.g[0] = gx + nx; r.g[1] = gy + ny;
      optimise(r.id, r.w, r.g, r.mem, r.id === 'sgd' || r.id === 'momentum' ? p.lr : p.lrA, p.hold);
      if (!(Math.hypot(r.w[0], r.w[1]) < FAR)) { r.lost = true; continue; }
      r.path.push(r.w[0], r.w[1]); if (r.path.length > 2 * PATH) r.path = r.path.filter((_, i) => i % 4 < 2 || i >= r.path.length - 2);
    }
    if (++s.t >= p.limit || s.runners.every((r) => r.lost)) s.done = true;
  },
  actions: { start(s, { x, y }) { const [a, b, c, d] = s.surface.box; Object.assign(s, descent.init(s.p, s.seed, [[Math.min(b, Math.max(a, x)), Math.min(d, Math.max(c, y))]])); } },
  keep: (s) => (s.from ? [[...s.from]] : null),
  measure: (s) => ({ t: s.t, ...Object.fromEntries(s.runners.map((r) => [r.id, r.lost ? null : Math.max(0, s.surface.f(r.w[0], r.w[1]) - s.surface.low)])) }),
  measures: [{ id: 't', name: 'Steps taken' }, ...RUNNERS.map((id) => ({ id, name: `${OPTIMISERS[id].name}, height above the lowest`, digits: 3 }))],
  charts: [{ id: 'height', name: 'Height above the lowest point', log: true, floor: 1e-12, series: RUNNERS.map((id) => ({ id, name: OPTIMISERS[id].name })) }],
  note(s) { const lost = s.runners.filter((r) => r.lost).map((r) => r.name); return lost.length ? `${lost.join(' and ')} flew off the map: the step size is too large for this surface.` : ''; },
};
export default descent;
