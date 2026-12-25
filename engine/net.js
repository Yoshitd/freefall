// A small network that sorts points in the plane into two kinds. Forward and backward passes written out by hand.
import { makeRng } from './rng.js';
import { OPTIMISERS, memory, optimise } from './optim.js';

/** f, and its slope written with the output y and the input z. gain scales the first weights. ReLU starts with a small bias: at exactly 0 it has a corner and no slope. */
export const ACTIVATIONS = {
  tanh: { name: 'tanh', f: Math.tanh, d: (y) => 1 - y * y, gain: 1, bias: 0 },
  relu: { name: 'ReLU', f: (z) => (z > 0 ? z : 0), d: (y, z) => (z > 0 ? 1 : 0), gain: Math.SQRT2, bias: 0.01 },
  sigmoid: { name: 'Sigmoid', f: (z) => 1 / (1 + Math.exp(-z)), d: (y) => y * (1 - y), gain: 1, bias: 0 },
};
export const SPAN = 1.2;   // the map shows -SPAN to SPAN both ways
const N = 240;             // training points, and as many unseen ones

/** Each gives [x, y, kind]; k counts points, r is the random source. */
export const DATA = {
  spiral: { name: 'Two spirals', make: (k, r, noise) => { const kind = k % 2, q = Math.sqrt(r.next()), a = q * 2.6 * Math.PI + kind * Math.PI, R = 0.1 + 0.95 * q; return [R * Math.cos(a) + noise * r.normal(), R * Math.sin(a) + noise * r.normal(), kind]; } },
  circles: { name: 'Ring around a disc', make: (k, r, noise) => { const kind = k % 2, R = kind ? 0.75 + 0.2 * r.next() : 0.45 * Math.sqrt(r.next()), a = r.next() * 2 * Math.PI; return [R * Math.cos(a) + noise * r.normal(), R * Math.sin(a) + noise * r.normal(), kind]; } },
  xor: { name: 'Checkerboard (XOR)', make: (k, r, noise) => { const kind = k % 2, sx = r.next() < 0.5 ? 1 : -1, sy = kind ? -sx : sx; return [sx * (0.1 + 0.85 * r.next()) + noise * r.normal(), sy * (0.1 + 0.85 * r.next()) + noise * r.normal(), kind]; } },
  blobs: { name: 'Two clouds', make: (k, r, noise) => { const kind = k % 2, c = kind ? 0.42 : -0.42; return [c + (0.16 + noise) * r.normal(), c + (0.16 + noise) * r.normal(), kind]; } },
  own: { name: 'Your own points', make: null },
};

/** Weights lie in one list: for each layer, (inputs + 1) numbers per neuron, the last being its bias. */
export function layout(sizes) { const at = []; let n = 0; for (let l = 1; l < sizes.length; l++) { at.push(n); n += sizes[l] * (sizes[l - 1] + 1); } return { sizes, at, count: n }; }
function firstWeights(lay, act, rng) {
  const w = new Float64Array(lay.count);
  for (let l = 1; l < lay.sizes.length; l++) { const m = lay.sizes[l - 1], out = l === lay.sizes.length - 1, sd = act.gain === 1 || out ? Math.sqrt(2 / (m + lay.sizes[l])) : act.gain / Math.sqrt(m); for (let j = 0; j < lay.sizes[l]; j++) { const k = lay.at[l - 1] + j * (m + 1); for (let i = 0; i < m; i++) w[k + i] = sd * rng.normal(); if (!out) w[k + m] = act.bias; } }
  return w;
}
const room = (lay) => ({ z: lay.sizes.map((n) => new Float64Array(n)), y: lay.sizes.map((n) => new Float64Array(n)), e: lay.sizes.map((n) => new Float64Array(n)) });

/** Fills y, layer by layer, and returns the raw output; its sigmoid is the chance of kind 1. */
export function forward({ lay, w, act, r }, x0, x1) {
  const { sizes, at } = lay, last = sizes.length - 1; r.y[0][0] = x0; r.y[0][1] = x1;
  for (let l = 1; l <= last; l++) {
    const inp = r.y[l - 1], m = sizes[l - 1], z = r.z[l], y = r.y[l]; let k = at[l - 1];
    for (let j = 0; j < sizes[l]; j++) { let sum = 0; for (let i = 0; i < m; i++) sum += w[k++] * inp[i]; z[j] = sum + w[k++]; y[j] = l === last ? z[j] : act.f(z[j]); }
  }
  return r.z[last][0];
}
const surprise = (z, kind) => Math.max(z, 0) - z * kind + Math.log1p(Math.exp(-Math.abs(z)));   // -log of the chance given to the right kind
/** Adds this point's share of the slope to g. Returns its loss. */
function backward(net, g, x0, x1, kind, weight) {
  const { lay, w, act, r } = net, { sizes, at } = lay, last = sizes.length - 1, z = forward(net, x0, x1);
  r.e[last][0] = (1 / (1 + Math.exp(-z)) - kind) * weight;
  for (let l = last; l > 0; l--) {
    const m = sizes[l - 1], inp = r.y[l - 1], e = r.e[l], below = r.e[l - 1]; let k = at[l - 1]; if (l > 1) below.fill(0);
    for (let j = 0; j < sizes[l]; j++) { const d = e[j]; if (l > 1) for (let i = 0; i < m; i++) below[i] += w[k + i] * d; for (let i = 0; i < m; i++) g[k++] += d * inp[i]; g[k++] += d; }
    if (l > 1) for (let i = 0; i < m; i++) below[i] *= act.d(inp[i], r.z[l - 1][i]);
  }
  return surprise(z, kind);
}
const isBias = (lay, visit) => { for (let l = 1; l < lay.sizes.length; l++) { const m = lay.sizes[l - 1]; for (let j = 0; j < lay.sizes[l]; j++) for (let i = 0; i < m; i++) visit(lay.at[l - 1] + j * (m + 1) + i); } };
/** Average loss over the points plus half of l2 times the squared weights (biases left alone), and its slope in g. */
export function lossAndSlope(net, points, l2, g) {
  g.fill(0); let sum = 0, sq = 0; for (const [a, b, kind] of points) sum += backward(net, g, a, b, kind, 1 / points.length);
  if (l2) isBias(net.lay, (k) => { sq += net.w[k] ** 2; g[k] += l2 * net.w[k]; });
  return sum / points.length + 0.5 * l2 * sq;
}
/**
 * Compares the hand-written slope with (loss(w + h) - loss(w - h)) / 2h for every weight. Relative error of the whole slope.
 * ReLU has corners. Where a corner lies within h, a smaller h is tried, so only a slope that is wrong stays wrong.
 */
export function checkSlope(net, points, l2) {
  const { w } = net, g = new Float64Array(w.length), spare = new Float64Array(w.length); lossAndSlope(net, points, l2, g);
  const at = (k, v) => { const was = w[k]; w[k] = v; const loss = lossAndSlope(net, points, l2, spare); w[k] = was; return loss; }, size = Math.hypot(...g);
  let diff = 0, b = 0;
  for (let k = 0; k < w.length; k++) {
    let num = Infinity;
    for (const h of [1e-5, 1e-6, 1e-7]) { const q = (at(k, w[k] + h) - at(k, w[k] - h)) / (2 * h); if (Math.abs(q - g[k]) < Math.abs(num - g[k])) num = q; if (Math.abs(num - g[k]) < 1e-7 * size) break; }
    diff += (g[k] - num) ** 2; b += num ** 2;
  }
  return Math.sqrt(diff) / (size + Math.sqrt(b) || 1);
}
export const makeNet = (hidden, actId, rng) => { const lay = layout([2, ...hidden, 1]), act = ACTIVATIONS[actId]; return { lay, act, w: firstWeights(lay, act, rng), r: room(lay) }; };

function score(net, points) { if (!points.length) return { loss: null, right: null }; let loss = 0, right = 0; for (const [a, b, kind] of points) { const z = forward(net, a, b); loss += surprise(z, kind); if (z > 0 === (kind === 1)) right++; } return { loss: loss / points.length, right: (100 * right) / points.length }; }

const net = {
  id: 'net', name: 'Neural Net', clock: 'steps', first: () => 500, dt: () => 1, rate: () => 240,
  params: [
    { id: 'data', name: 'Points', def: 'spiral', restart: true, options: Object.entries(DATA).map(([id, d]) => ({ id, name: d.name })) }, { id: 'noise', name: 'Noise in the points', min: 0, max: 0.3, step: 0.01, def: 0.02, restart: true, when: (p) => p.data !== 'own' },
    { id: 'layers', name: 'Hidden layers', min: 0, max: 4, step: 1, def: 2, restart: true }, { id: 'width', name: 'Neurons in each', min: 1, max: 12, step: 1, def: 8, restart: true, when: (p) => p.layers > 0 },
    { id: 'act', name: 'Activation', def: 'tanh', restart: true, options: Object.entries(ACTIVATIONS).map(([id, a]) => ({ id, name: a.name })), when: (p) => p.layers > 0 },
    { id: 'opt', name: 'Optimiser', def: 'adam', options: Object.entries(OPTIMISERS).map(([id, o]) => ({ id, name: o.name, sets: { lr: { sgd: 0.3, momentum: 0.05, rmsprop: 0.005, adam: 0.02 }[id] } })), help: 'Choosing one also sets a learning rate that suits it.' },
    { id: 'lr', name: 'Learning rate', min: 1e-4, max: 3, step: 1e-4, def: 0.02, log: true }, { id: 'batch', name: 'Points in a batch', min: 1, max: 128, step: 1, def: 32 },
    { id: 'l2', name: 'Weight penalty (L2)', min: 0, max: 0.1, step: 0.0005, def: 0 },
  ],
  presets: [
    { id: 'spiral', name: 'Two Spirals', params: {} }, { id: 'circles', name: 'Ring And Disc', params: { data: 'circles', layers: 1, width: 4 } }, { id: 'xor', name: 'Checkerboard', params: { data: 'xor', layers: 1, width: 4 } },
    { id: 'none', name: 'No Hidden Layer', params: { data: 'xor', layers: 0 } }, { id: 'over', name: 'Learned By Heart', params: { data: 'blobs', noise: 0.3, layers: 3, width: 12 } }, { id: 'own', name: 'Your Own Points', params: { data: 'own' } },
  ],
  extra: { name: 'points', cols: 3, max: 400, lo: [-SPAN, -SPAN, 0], hi: [SPAN, SPAN, 1] },
  fix(p) { for (const k of ['layers', 'width', 'batch']) p[k] = Math.round(p[k]); return []; },
  init(p, seed, extra) {
    const rng = makeRng(seed), make = DATA[p.data].make, all = make ? Array.from({ length: 2 * N }, (_, k) => make(k, rng, p.noise)) : [];
    const points = make ? all.slice(0, N) : (extra ?? []).map(([x, y, k]) => [x, y, Math.round(k)]), hidden = Array(p.layers).fill(p.width), n = makeNet(hidden, p.act, makeRng(seed + 7919));
    const s = { p, t: 0, net: n, mem: memory(n.w.length), g: new Float64Array(n.w.length), points, unseen: all.slice(N), rng, order: [], batchLoss: null, scored: null, scoredAt: -1, checked: null, broken: false };
    return s;
  },
  tune(s, p) { if (p.opt !== s.p.opt) s.mem = memory(s.net.w.length); s.p = p; },
  step(s) {
    const { p, net: n, points } = s; if (!points.length || s.broken) return;
    const batch = []; while (batch.length < Math.min(p.batch, points.length)) { if (!s.order.length) { s.order = points.map((_, i) => i); for (let i = s.order.length - 1; i > 0; i--) { const j = s.rng.int(i + 1); [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; } } batch.push(points[s.order.pop()]); }
    lossAndSlope(n, batch, p.l2, s.g); optimise(p.opt, n.w, s.g, s.mem, p.lr); s.t++;
    if (s.t % 16 === 0 && !n.w.every((v) => Math.abs(v) < 1e8)) s.broken = true;
  },
  actions: {
    /** {x, y, kind}. The first point drawn by hand leaves the ready-made ones behind. */
    point(s, { x, y, kind }) { if (s.points.length >= 400) return false; s.points = [...s.points, [x, y, kind]]; s.order = []; s.scoredAt = -1; return true; },
    undo(s) { s.points = s.points.slice(0, -1); s.order = []; s.scoredAt = -1; }, clear(s) { s.points = []; s.order = []; s.scoredAt = -1; },
    check(s) { s.checked = s.points.length ? checkSlope(s.net, s.points.slice(0, 32), s.p.l2) : null; },
  },
  keep: (s) => (s.p.data === 'own' && s.points.length ? s.points.map((q) => [...q]) : null),
  measure(s) {
    if (s.scoredAt < 0 || s.t - s.scoredAt >= 8) { s.scored = { a: score(s.net, s.points), b: score(s.net, s.unseen) }; s.scoredAt = s.t; }
    const { a, b } = s.scored; return { t: s.t, epoch: s.points.length ? (s.t * Math.min(s.p.batch, s.points.length)) / s.points.length : null, loss: a.loss, unseen: b.loss, right: a.right, rightUnseen: b.right, weights: s.net.w.length, checked: s.checked };
  },
  measures: [
    { id: 't', name: 'Steps taken' }, { id: 'epoch', name: 'Times through the points', digits: 4 }, { id: 'loss', name: 'Loss, training points', digits: 3 }, { id: 'unseen', name: 'Loss, unseen points', digits: 3 },
    { id: 'right', name: 'Right, training points', unit: '%', digits: 4 }, { id: 'rightUnseen', name: 'Right, unseen points', unit: '%', digits: 4 }, { id: 'weights', name: 'Weights and biases' }, { id: 'checked', name: 'Slope check, relative error', digits: 2 },
  ],
  charts: [{ id: 'loss', name: 'Loss', log: true, floor: 1e-6, series: [{ id: 'loss', name: 'Training points' }, { id: 'unseen', name: 'Unseen points' }] }],
  note: (s) => (s.broken ? 'The weights grew without limit: the learning rate is too large. Lower it and reset.' : !s.points.length ? 'Tap the map to place points. Then press Run.' : ''),
};
export default net;

/** Every neuron's output on a grid of side by side spots over the map: {maps: Float32Array[] per neuron, out: chance of kind 1}. */
export function picture({ net: n }, side) {
  const { sizes } = n.lay, maps = sizes.slice(1, -1).map((c) => Array.from({ length: c }, () => new Float32Array(side * side))), out = new Float32Array(side * side);
  for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++, k++) {
    const z = forward(n, -SPAN + (2 * SPAN * (i + 0.5)) / side, SPAN - (2 * SPAN * (j + 0.5)) / side); out[k] = 1 / (1 + Math.exp(-z));
    for (let l = 0; l < maps.length; l++) for (let q = 0; q < maps[l].length; q++) maps[l][q][k] = n.r.y[l + 1][q];
  }
  return { maps, out };
}
