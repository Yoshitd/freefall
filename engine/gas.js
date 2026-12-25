// Hard discs in a box, with the mass of argon. Nanometres, picoseconds, atomic mass units; 1 nm/ps is 1000 m/s.
import { makeRng } from './rng.js';

export const BOX = 40, TALL = 25;                       // nm
export const MASS = 39.948, K = 0.00831446;             // u; Boltzmann's constant in u nm^2 / (ps^2 K)
export const MN = 1.660539;                             // 1 u/ps^2 of pressure in a flat world is this many mN/m
const CELL = 1.6, CX = Math.ceil(BOX / CELL), CY = Math.ceil(TALL / CELL);
const LONG = 400, BINS = 30, SETTLE = 2;                // ps of wall hits kept; bars in the chart; ps the bath takes

/** Pressure over N k T / A for hard discs that fill the share f of the box (Henderson 1975). */
export const crowding = (f) => (1 + (f * f) / 8) / (1 - f) ** 2;
/**
 * Average push on the walls over N k T / A, for n discs of width d in a wide by tall box.
 * Discs keep half their width away from a wall, so the middle is a little denser and the corners push a little less:
 * scaled particle theory gives the tension of a flat wall as k T f / ((1 - f) pi r).
 */
export function squeezed(n, d, wide, tall) {
  const A = wide * tall, P = 2 * (wide + tall), r = d / 2, disc = Math.PI * r * r; let f = (n * disc) / A;
  for (let i = 0; i < 30; i++) f = (n * disc) / A / (1 - (r * (1 - f) * P) / ((1 + f) * A));
  return ((f / disc) * crowding(f) - (8 * f) / ((1 - f) * Math.PI * r * P)) * (A / n);
}

export function heat(s) { let e = 0; for (let i = 0; i < s.n; i++) e += s.vx[i] ** 2 + s.vy[i] ** 2; return (0.5 * MASS * e) / (s.n * K); }   // kelvin: in a flat world the mean energy is k T
function scaleTo(s, T) { const f = Math.sqrt(T / heat(s)); for (let i = 0; i < s.n; i++) { s.vx[i] *= f; s.vy[i] *= f; } }
function restartGauge(s) { s.hits.fill(0); s.gauge = 0; s.gaugeAt = 0; s.sinceGauge = 0; }

function collide(s) {
  const { n, x, y, vx, vy, head, next } = s, d = s.p.size, d2 = d * d; head.fill(-1);
  for (let i = 0; i < n; i++) { const c = Math.min(CY - 1, Math.max(0, (y[i] / CELL) | 0)) * CX + Math.min(CX - 1, Math.max(0, (x[i] / CELL) | 0)); next[i] = head[c]; head[c] = i; }
  for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) for (let i = head[cy * CX + cx]; i >= 0; i = next[i]) {
    for (let k = 0; k < 5; k++) {   // this cell, then right, and the three above
      const qx = cx + (k === 1 || k === 4 ? 1 : k === 2 ? -1 : 0), qy = cy + (k > 1 ? 1 : 0); if (qx < 0 || qx >= CX || qy >= CY) continue;
      for (let j = k ? head[qy * CX + qx] : next[i]; j >= 0; j = next[j]) {
        const dx = x[j] - x[i], dy = y[j] - y[i], r2 = dx * dx + dy * dy; if (r2 >= d2) continue;
        const ux = vx[j] - vx[i], uy = vy[j] - vy[i], b = dx * ux + dy * uy; if (b >= 0) continue;
        // back to the moment they touched, swap the speeds along the line between them, then forward again
        const u2 = ux * ux + uy * uy, back = (b + Math.sqrt(b * b - u2 * (r2 - d2))) / u2, nx = dx - ux * back, ny = dy - uy * back, q = (ux * nx + uy * ny) / d2;
        vx[i] += q * nx; vy[i] += q * ny; vx[j] -= q * nx; vy[j] -= q * ny;
        x[i] += q * nx * back; y[i] += q * ny * back; x[j] -= q * nx * back; y[j] -= q * ny * back; s.meetings++;
      }
    }
  }
}

export default {
  id: 'gas', name: 'Gas In A Box', clock: 'ps', first: () => 50, dt: () => 0.04, rate: () => 25,
  params: [
    { id: 'n', name: 'Atoms', min: 50, max: 600, step: 10, def: 300, restart: true }, { id: 'T', name: 'Temperature to set', unit: 'K', min: 50, max: 1000, step: 10, def: 300, help: 'Heats or cools the gas to this at once.' },
    { id: 'width', name: 'Piston at', unit: 'nm', min: 14, max: 40, step: 0.5, def: 40 }, { id: 'pace', name: 'Speed of the piston', unit: 'm/s', min: 5, max: 400, step: 5, def: 60, log: true },
    { id: 'bath', name: 'Keep the temperature', flag: true, def: false, help: 'Lets heat in and out, as if the box stood in a large bath.' },
    { id: 'size', name: 'Width of an atom', unit: 'nm', min: 0.05, max: 1.4, step: 0.01, def: 0.34, restart: true },
    { id: 'start', name: 'Atoms start', def: 'same', restart: true, options: [{ id: 'same', name: 'All at one speed' }, { id: 'settled', name: 'Already settled' }, { id: 'half', name: 'Settled, in the left half' }] },
  ],
  presets: [
    { id: 'one', name: 'All At One Speed', params: {} }, { id: 'half', name: 'Let Out Of One Half', params: { start: 'half' } }, { id: 'press', name: 'Pressed Slowly', params: { start: 'settled', width: 24, pace: 20 } },
    { id: 'slam', name: 'Pressed Fast', params: { start: 'settled', width: 24, pace: 300 } }, { id: 'fat', name: 'Big Atoms', params: { size: 1.1, start: 'settled' } },
  ],
  fix(p) {
    p.n = Math.round(p.n); const room = p.start === 'half' ? BOX / 2 : BOX, notes = [];
    const most = Math.floor((0.36 * room * TALL) / (Math.PI * (p.size / 2) ** 2) / 10) * 10; if (p.n > most) { p.n = most; notes.push(`Only ${most} atoms this wide fit at the start, so that is how many there are.`); }
    const least = Math.ceil((2 * p.n * Math.PI * (p.size / 2) ** 2) / (0.55 * TALL)) / 2; if (p.width < least) { p.width = least; notes.push(`The piston stops at ${least} nm: further in the atoms would lock together.`); }
    return notes;
  },
  init(p, seed) {
    const rng = makeRng(seed), n = p.n, room = p.start === 'half' ? BOX / 2 : BOX, s = { p, t: 0, n, wall: BOX, push: 0, meetings: 0, hits: new Float64Array(LONG), bars: new Float64Array(BINS), barsFor: 0, clock: 0,
      ...Object.fromEntries(['x', 'y', 'vx', 'vy'].map((k) => [k, new Float64Array(n)])), next: new Int32Array(n), head: new Int32Array(CX * CY) };
    const cols = Math.ceil(Math.sqrt((n * room) / TALL)), rows = Math.ceil(n / cols), spots = Array.from({ length: cols * rows }, (_, i) => i);
    for (let i = spots.length - 1; i > 0; i--) { const j = rng.int(i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const sx = (room - p.size) / cols, sy = (TALL - p.size) / rows, wob = Math.max(0, Math.min(sx, sy) - p.size) * 0.45, sigma = Math.sqrt((K * p.T) / MASS);
    for (let i = 0; i < n; i++) {
      s.x[i] = p.size / 2 + ((spots[i] % cols) + 0.5) * sx + (rng.next() * 2 - 1) * wob; s.y[i] = p.size / 2 + (Math.floor(spots[i] / cols) + 0.5) * sy + (rng.next() * 2 - 1) * wob;
      if (p.start === 'same') { const a = rng.next() * 2 * Math.PI; s.vx[i] = sigma * Math.SQRT2 * Math.cos(a); s.vy[i] = sigma * Math.SQRT2 * Math.sin(a); } else { s.vx[i] = sigma * rng.normal(); s.vy[i] = sigma * rng.normal(); }
    }
    s.half = Float64Array.from(s.x); scaleTo(s, p.T); restartGauge(s); this.sample(s); return s;
  },
  tune(s, p) {
    if (p.T !== s.p.T) scaleTo(s, p.T);
    if (p.T !== s.p.T || p.width !== s.p.width) { restartGauge(s); s.bars.fill(0); s.barsFor = 0; }
    s.p = p;
  },
  /** Adds the speeds now to the bars; what was there counts less and less, so the bars follow the gas. */
  sample(s) {
    const top = this.reach(s); for (let b = 0; b < BINS; b++) s.bars[b] *= 0.96; s.barsFor = s.barsFor * 0.96 + 1;
    for (let i = 0; i < s.n; i++) { const b = Math.floor((Math.hypot(s.vx[i], s.vy[i]) / top) * BINS); if (b < BINS) s.bars[b]++; }
  },
  /** Fastest speed on the chart, in nm/ps. It only moves in steps, so that bars keep their meaning. */
  reach(s) { const T = heat(s); if (!s.scale || T > 1.5 * s.scale || T < 0.6 * s.scale) { s.scale = T; s.bars.fill(0); s.barsFor = 0; } return 4.2 * Math.sqrt((K * s.scale) / MASS); },
  step(s, dt) {
    const { p, n, x, y, vx, vy } = s, r = p.size / 2, gap = p.width - s.wall, pace = p.pace / 1000;
    s.push = Math.abs(gap) < pace * dt ? 0 : Math.sign(gap) * pace; if (s.push) s.wall += s.push * dt; else if (gap) { s.wall = p.width; }
    let kick = 0; const right = s.wall - r;
    for (let i = 0; i < n; i++) {
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      if (x[i] < r) { x[i] = 2 * r - x[i]; vx[i] = -vx[i]; kick += 2 * vx[i]; } else if (x[i] > right && vx[i] > s.push) { x[i] = 2 * right - x[i]; const w = 2 * s.push - vx[i]; kick += vx[i] - w; vx[i] = w; }
      if (y[i] < r) { y[i] = 2 * r - y[i]; vy[i] = -vy[i]; kick += 2 * vy[i]; } else if (y[i] > TALL - r) { y[i] = 2 * (TALL - r) - y[i]; vy[i] = -vy[i]; kick -= 2 * vy[i]; }
    }
    collide(s); s.t += dt;
    if (p.bath) { const T = heat(s), f = Math.sqrt(1 + ((p.T / T - 1) * dt) / SETTLE); for (let i = 0; i < n; i++) { vx[i] *= f; vy[i] *= f; } }
    s.sinceGauge += (kick * MASS) / (2 * (s.wall + TALL)); s.clock += dt;   // push on the walls per length of wall
    if (s.clock >= 1) { s.clock -= 1; s.hits[s.gaugeAt] = s.sinceGauge; s.sinceGauge = 0; s.gaugeAt = (s.gaugeAt + 1) % LONG; s.gauge = Math.min(LONG, s.gauge + 1); if (s.push) restartGauge(s); this.sample(s); }
  },
  measure(s) {
    const T = heat(s), ideal = ((s.n * K * T) / (s.wall * TALL)) * MN; let sum = 0; for (let k = 0; k < s.gauge; k++) sum += s.hits[k];
    let left = 0; for (let i = 0; i < s.n; i++) if (s.x[i] < s.wall / 2) left++;
    return { t: s.t, T, wall: s.wall, pressure: s.gauge >= 40 ? (sum / s.gauge) * MN : null, ideal, real: ideal * squeezed(s.n, s.p.size, s.wall, TALL), left: (100 * left) / s.n, average: s.gauge, meetings: s.meetings };
  },
  measures: [
    { id: 'T', name: 'Temperature', unit: 'K', digits: 4 }, { id: 'pressure', name: 'Pressure from wall hits', unit: 'mN/m', digits: 3 }, { id: 'ideal', name: 'NkT/A', unit: 'mN/m', digits: 3 }, { id: 'real', name: 'The same, with room for the atoms', unit: 'mN/m', digits: 3 },
    { id: 'wall', name: 'Piston', unit: 'nm', digits: 3 }, { id: 'left', name: 'Atoms in the left half', unit: '%', digits: 3 }, { id: 'meetings', name: 'Collisions so far' }, { id: 'average', name: 'Pressure averaged over', unit: 'ps' },
  ],
  charts: [
    { id: 'speeds', name: 'How fast the atoms are', profile: true },
    { id: 'pressure', name: 'Pressure', unit: 'mN/m', least: 0.1, series: [{ id: 'pressure', name: 'Wall hits' }, { id: 'ideal', name: 'NkT/A' }] }, { id: 'T', name: 'Temperature', unit: 'K', least: 20, series: [{ id: 'T', name: 'Temperature' }] },
  ],
  profile(s) {
    const top = this.reach(s), w = top / BINS, T = heat(s), m = MASS / (K * T), all = s.barsFor * s.n || 1, x = Array.from({ length: BINS }, (_, b) => (b + 0.5) * w * 1000);
    return { x, y: [{ name: 'Atoms', bars: true, values: Array.from(s.bars, (c) => (100 * c) / all) }, { name: 'Maxwell-Boltzmann', values: x.map((_, b) => 100 * (Math.exp((-m * (b * w) ** 2) / 2) - Math.exp((-m * ((b + 1) * w) ** 2) / 2))) }], xName: 'm/s', yName: '% of atoms in each bar' };
  },
  note: (s) => (s.push ? 'The piston is moving. The pressure is averaged again once it stops.' : s.gauge < 40 ? 'Counting wall hits for the pressure.' : ''),
};
