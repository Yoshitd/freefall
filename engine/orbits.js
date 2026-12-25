// N bodies under gravity. Lengths in AU, time in years, mass in Suns, so G = 4 pi^2.
import { makeRng } from './rng.js';

export const G = 4 * Math.PI ** 2;
export const EARTH = 3.003e-6;          // Earth's mass in Suns
export const KMS = 4.740470;            // 1 AU per year in km/s
const MAX = 24, TRAIL = 420, TRAIL_EVERY = 10;
// Yoshida's fourth-order symplectic composition
const CBRT2 = Math.cbrt(2), W1 = 1 / (2 - CBRT2), W0 = -CBRT2 * W1;
const C = [W1 / 2, (W0 + W1) / 2, (W0 + W1) / 2, W1 / 2], D = [W1, W0, W1];

/** Bodies touch and merge at this distance from their centre, in AU. About four times the real Sun, so that a hit can be seen. */
export const radius = (m) => Math.max(0.002, 0.02 * Math.cbrt(m));

/** Two bodies on a Kepler orbit about their common centre, starting at their closest. Semi-major axis a, eccentricity e. */
function twoBody(m1, m2, a, e) {
  const M = m1 + m2, r = a * (1 - e), v = Math.sqrt((G * M * (1 + e)) / r);
  return [[m1, (-r * m2) / M, 0, 0, (-v * m2) / M], [m2, (r * m1) / M, 0, 0, (v * m1) / M]];
}
const circular = (M, m, r, angle) => { const v = Math.sqrt((G * M) / r); return [m, r * Math.cos(angle), r * Math.sin(angle), -v * Math.sin(angle), v * Math.cos(angle)]; };

const SYSTEMS = {
  pair: (p) => twoBody(p.star, EARTH, 1, p.ecc),
  eight() {   // Chenciner and Montgomery's solution, values from Simo; its units have G = 1, so speeds grow by 2 pi
    const x = 0.97000436, y = -0.24308753, vx = 0.93240737 * 2 * Math.PI, vy = 0.86473146 * 2 * Math.PI;
    return [[1, x, y, vx / 2, vy / 2], [1, -x, -y, vx / 2, vy / 2], [1, 0, 0, -vx, -vy]];
  },
  binary: (p) => [...twoBody(p.star, 0.6 * p.star, 1, p.ecc), circular(1.6 * p.star, EARTH, 3.6, 1)],
  sling: () => [[0.01, -3.0, 0, 1.5, 0], [1e-15, 0.13, 3.0, 0, -1.4]],
  suns(p, rng) {
    const n = p.suns, R = n === 1 ? 0 : 0.3 + 0.1 * n, bodies = [];
    let pull = 0; for (let k = 1; k < n; k++) pull += 1 / (4 * Math.sin((Math.PI * k) / n));
    const v = n === 1 ? 0 : Math.sqrt((G * p.star * pull) / R);
    for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (2 * Math.PI * i) / n; bodies.push([p.star, R * Math.cos(a), R * Math.sin(a), -v * Math.sin(a), v * Math.cos(a)]); }
    for (let i = 0; i < p.planets; i++) bodies.push(circular(n * p.star, EARTH, (n === 1 ? 0.4 : 3.2 * R) * 1.42 ** i, rng.next() * 2 * Math.PI));
    return bodies;
  },
};

function pull(s) {
  const { n, m, x, y, ax, ay } = s, g = G * s.p.gravity;
  ax.fill(0, 0, n); ay.fill(0, 0, n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const dx = x[j] - x[i], dy = y[j] - y[i], r2 = dx * dx + dy * dy, k = g / (r2 * Math.sqrt(r2));
    ax[i] += k * m[j] * dx; ay[i] += k * m[j] * dy; ax[j] -= k * m[i] * dx; ay[j] -= k * m[i] * dy;
  }
}
/** One fourth-order step of the given length. */
export function leap(s, dt) {
  const { n, x, y, vx, vy, ax, ay } = s;
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < n; i++) { x[i] += C[k] * dt * vx[i]; y[i] += C[k] * dt * vy[i]; }
    if (k === 3) break;
    pull(s);
    for (let i = 0; i < n; i++) { vx[i] += D[k] * dt * ax[i]; vy[i] += D[k] * dt * ay[i]; }
  }
}
/** How many halvings of dt the closest pair needs, from its free-fall time and its crossing time. */
function halvings(s, dt) {
  const { n, m, x, y, vx, vy } = s, g = G * s.p.gravity; let need = Infinity;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const r2 = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2, v2 = (vx[j] - vx[i]) ** 2 + (vy[j] - vy[i]) ** 2, r = Math.sqrt(r2);
    need = Math.min(need, (r2 * r) / (g * (m[i] + m[j])), r2 / v2);
  }
  return Math.min(9, Math.max(0, Math.ceil(Math.log2(dt / (0.02 * Math.sqrt(need))))));
}
function merge(s) {
  for (let i = 0; i < s.n; i++) for (let j = i + 1; j < s.n; j++) {
    const { m, x, y, vx, vy } = s;
    if (Math.hypot(x[j] - x[i], y[j] - y[i]) > radius(m[i]) + radius(m[j])) continue;
    const M = m[i] + m[j], big = m[i] >= m[j] ? i : j, small = i + j - big;
    for (const a of [x, y, vx, vy]) a[big] = (a[i] * m[i] + a[j] * m[j]) / M;
    m[big] = M; s.merged++;
    s.n--; for (const a of [m, x, y, vx, vy]) { a.copyWithin(small, small + 1, s.n + 1); }
    s.trails.splice(small, 1); s.ids.splice(small, 1);
    baseline(s); return merge(s);
  }
}

export function totals(s) {
  const { n, m, x, y, vx, vy } = s, g = G * s.p.gravity; let kin = 0, pot = 0, L = 0, Lsize = 0, px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    kin += 0.5 * m[i] * (vx[i] ** 2 + vy[i] ** 2); px += m[i] * vx[i]; py += m[i] * vy[i];
    const l = m[i] * (x[i] * vy[i] - y[i] * vx[i]); L += l; Lsize += Math.abs(l);
    for (let j = i + 1; j < n; j++) pot -= (g * m[i] * m[j]) / Math.hypot(x[j] - x[i], y[j] - y[i]);
  }
  return { E: kin + pot, Esize: kin - pot, L, Lsize, px, py };
}
/** Energy and turning are compared with the moment the forces or the bodies last changed. */
function baseline(s) { s.base = totals(s); s.turn = null; }

function add(s, [m, x, y, vx, vy]) {
  const i = s.n++; s.m[i] = m; s.x[i] = x; s.y[i] = y; s.vx[i] = vx; s.vy[i] = vy;
  s.trails.push({ x: new Float32Array(TRAIL), y: new Float32Array(TRAIL), at: 0, len: 0 }); s.ids.push(s.nextId++);
}
const blank = (p) => ({ p, t: 0, n: 0, ...Object.fromEntries(['m', 'x', 'y', 'vx', 'vy', 'ax', 'ay'].map((k) => [k, new Float64Array(MAX)])), trails: [], ids: [], nextId: 0, count: 0, merged: 0, thrown: false, year: null });

/** Speed and direction for a circular orbit around the heaviest body, at a point. */
export function circleAt(s, x, y) {
  let b = 0; for (let i = 1; i < s.n; i++) if (s.m[i] > s.m[b]) b = i;
  const dx = x - s.x[b], dy = y - s.y[b], r = Math.hypot(dx, dy) || 1, v = Math.sqrt((G * s.p.gravity * s.m[b]) / r);
  return { vx: s.vx[b] - (v * dy) / r, vy: s.vy[b] + (v * dx) / r };
}

const orbits = {
  id: 'orbits', name: 'Orbits', clock: 'years', first: () => 1, dt: () => 1 / 2000, rate: () => 0.25,
  params: [
    { id: 'system', name: 'Start with', restart: true, forgets: true, def: 'pair', options: [
      { id: 'pair', name: 'A sun and a planet', sets: { view: 3.6, ecc: 0.017 } }, { id: 'binary', name: 'Two suns, one planet', sets: { view: 9, ecc: 0.2 } }, { id: 'eight', name: 'Three in a figure eight', sets: { view: 3 } },
      { id: 'sling', name: 'Slingshot', sets: { view: 7 } }, { id: 'suns', name: 'A ring of suns', sets: { view: 7 } }] },
    { id: 'gravity', name: 'Gravity', unit: '×', min: 0, max: 4, step: 0.05, def: 1, help: 'Strength of gravity everywhere, against the real value.' },
    { id: 'star', name: 'Mass of each sun', unit: 'Suns', min: 0.1, max: 5, step: 0.1, def: 1, restart: true, forgets: true, when: (p) => p.system !== 'eight' && p.system !== 'sling' },
    { id: 'ecc', name: 'Stretch of the orbit', min: 0, max: 0.9, step: 0.001, def: 0.017, restart: true, forgets: true, help: 'Eccentricity: 0 is a circle.', when: (p) => p.system === 'pair' || p.system === 'binary' },
    { id: 'suns', name: 'Suns', min: 1, max: 5, step: 1, def: 3, restart: true, forgets: true, when: (p) => p.system === 'suns' },
    { id: 'planets', name: 'Planets', min: 0, max: 8, step: 1, def: 3, restart: true, forgets: true, when: (p) => p.system === 'suns' },
    { id: 'mass', name: 'Mass of a thrown planet', unit: 'Earths', min: 0.1, max: 1e6, step: 0.1, def: 1, log: true, help: 'The Sun is about 333,000 Earths.' },
    { id: 'view', name: 'Width of the view', unit: 'AU', min: 0.5, max: 40, step: 0.1, def: 3.6, log: true, help: '1 AU is the distance from the Sun to the Earth.' },
  ],
  presets: [
    { id: 'earth', name: 'Sun And Earth', params: {} }, { id: 'comet', name: 'Stretched Orbit', params: { ecc: 0.7 } }, { id: 'eight', name: 'Figure Eight', params: { system: 'eight' } },
    { id: 'binary', name: 'Two Suns', params: { system: 'binary' } }, { id: 'sling', name: 'Slingshot', params: { system: 'sling' } },
    { id: 'three', name: 'Three Suns', params: { system: 'suns', suns: 3, planets: 2 } }, { id: 'little', name: 'Little Solar System', params: { system: 'suns', suns: 1, planets: 6, view: 6 } },
  ],
  extra: { name: 'bodies', cols: 5, max: MAX, lo: [1e-15, -100, -100, -200, -200], hi: [10, 100, 100, 200, 200] },
  fix(p) { for (const k of ['suns', 'planets']) p[k] = Math.round(p[k]); return []; },

  init(p, seed, extra) {
    const s = blank(p);
    for (const b of extra ?? SYSTEMS[p.system](p, makeRng(seed))) add(s, b);
    s.thrown = !!extra; baseline(s); return s;
  },
  tune(s, p) { const g = s.p.gravity; s.p = p; if (p.gravity !== g) baseline(s); },
  step(s, dt) {
    const k = 2 ** halvings(s, dt);
    for (let i = 0; i < k; i++) leap(s, dt / k);
    s.t += dt;
    if (s.count++ % TRAIL_EVERY === 0) for (let i = 0; i < s.n; i++) { const q = s.trails[i]; q.x[q.at] = s.x[i]; q.y[q.at] = s.y[i]; q.at = (q.at + 1) % TRAIL; q.len = Math.min(TRAIL, q.len + 1); }
    merge(s); watchYear(s, dt);
    if (s.p.system === 'sling' && !s.thrown && s.t > 4.9999) s.done = true;   // the probe is long gone by then
  },
  actions: {
    /** {x, y, vx, vy} in AU and AU per year; without a speed it gets the one for a circle. */
    throw(s, { x, y, vx, vy }) {
      if (s.n >= MAX) return false;
      if (vx === undefined) ({ vx, vy } = circleAt(s, x, y));
      add(s, [s.p.mass * EARTH, x, y, vx, vy]); s.thrown = true; baseline(s); return true;
    },
  },
  keep(s) { return s.thrown ? Array.from({ length: s.n }, (_, i) => [s.m[i], s.x[i], s.y[i], s.vx[i], s.vy[i]]) : null; },

  /** Where a planet thrown now would go: {x, y} lists over `years`. */
  foresee(s, { x, y, vx, vy }, years = 1.5) {
    const c = blank(s.p); for (let i = 0; i < s.n; i++) add(c, [s.m[i], s.x[i], s.y[i], s.vx[i], s.vy[i]]);
    if (c.n >= MAX) return { x: [], y: [] };
    if (vx === undefined) ({ vx, vy } = circleAt(s, x, y));
    add(c, [s.p.mass * EARTH, x, y, vx, vy]);
    const out = { x: [x], y: [y] }, n = 300, dt = years / n, me = c.n - 1;
    for (let i = 0; i < n; i++) {
      const k = 2 ** halvings(c, dt); for (let j = 0; j < k; j++) leap(c, dt / k);
      out.x.push(c.x[me]); out.y.push(c.y[me]);
      for (let j = 0; j < me; j++) if (Math.hypot(c.x[me] - c.x[j], c.y[me] - c.y[j]) < radius(c.m[me]) + radius(c.m[j])) return out;
    }
    return out;
  },

  measure(s) {
    const now = totals(s), b = s.base, two = s.n === 2 && s.p.gravity > 0, last = s.n - 1;
    const share = (d, size) => Math.abs(d) / (size || 1);
    let kepler = null;
    if (two) {
      const mu = G * s.p.gravity * (s.m[0] + s.m[1]), r = Math.hypot(s.x[1] - s.x[0], s.y[1] - s.y[0]), v2 = (s.vx[1] - s.vx[0]) ** 2 + (s.vy[1] - s.vy[0]) ** 2;
      const a = 1 / (2 / r - v2 / mu); kepler = a > 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / mu) : null;
    }
    return { t: s.t, bodies: s.n, energy: share(now.E - b.E, b.Esize), turning: share(now.L - b.L, b.Lsize), year: two ? s.year : null, kepler: two && s.m[1] > 1e-12 ? kepler : null,
      speed: Math.hypot(s.vx[last], s.vy[last]) * KMS };
  },
  measures: [
    { id: 'year', name: 'Measured year', unit: 'years', digits: 6 }, { id: 'kepler', name: 'Year from Kepler’s law', unit: 'years', digits: 6 }, { id: 'speed', name: 'Speed of the last body', unit: 'km/s', digits: 4 },
    { id: 'bodies', name: 'Bodies' }, { id: 'energy', name: 'Energy drift', digits: 2 }, { id: 'turning', name: 'Angular momentum drift', digits: 2 },
  ],
  charts: [
    { id: 'speed', name: 'Speed of the last body', unit: 'km/s', least: 2, series: [{ id: 'speed', name: 'Speed' }] },
    { id: 'drift', name: 'Drift since the last change', log: true, floor: 1e-17, series: [{ id: 'energy', name: 'Energy' }, { id: 'turning', name: 'Angular momentum' }] },
  ],
  note: (s) => (totals(s).E - s.base.E > 1e-3 * s.base.Esize ? 'Bodies passed so close that the steps could not follow them exactly. The energy drift shows how far off this run is.' : ''),
};
export default orbits;

/** Measures one full turn of the second body around the first. */
function watchYear(s, dt) {
  if (s.n !== 2) { s.year = null; return; }
  const a = Math.atan2(s.y[1] - s.y[0], s.x[1] - s.x[0]), q = s.turn;
  if (!q) { s.turn = { last: a, sum: 0, from: s.t }; s.year = null; return; }
  const d = Math.atan2(Math.sin(a - q.last), Math.cos(a - q.last)), before = Math.abs(q.sum);
  q.last = a; q.sum += d;
  const full = 2 * Math.PI;
  if (Math.abs(q.sum) >= full) { s.year = s.t - dt * ((Math.abs(q.sum) - full) / (Math.abs(q.sum) - before)) - q.from; q.sum = 0; q.last = a; q.from = s.t; }
}
