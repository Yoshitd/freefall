// The wave equation on a grid: u_tt = c^2 (u_xx + u_yy) - 2 g u_t. Metres and seconds; the height u is in centimetres.
export const NX = 320, NY = 200, H = 0.0075;            // 2.4 m by 1.5 m
export const WIDE = NX * H, TALL = NY * H;
const W = NX + 2, SOFT = 30;                            // a border of closed cells; cells over which a soft edge fades waves out
export const SOURCE_X = 0.45, WALL_X = 0.9, SCREEN_X = 1.98;   // SCREEN_X lies just before the soft edge
const COURANT = 0.6, CELLS_PER_WAVE = 9, DROP = 0.022;
export const cell = (x, y) => (Math.min(NY - 1, Math.max(0, Math.floor(y / H))) + 1) * W + Math.min(NX - 1, Math.max(0, Math.floor(x / H))) + 1;

const sources = {
  none: () => {},
  /** A line across the tank. This strength gives waves of exactly the set height on both sides. */
  line(s, dt, push) { const i0 = cell(SOURCE_X, 0), k = (2 * s.w * s.p.c * s.p.height * push * dt) / H; for (let j = 0; j < NY; j++) s.v[i0 + j * W] += k * s.o[i0 + j * W]; },
  /** A small round paddle. */
  point(s, dt, push) { const k = 4 * s.p.c ** 2 * s.p.height * Math.sqrt((Math.PI * s.w * 0.1) / (2 * s.p.c)) * push * dt; for (const [i, f] of s.paddle) s.v[i] += k * f * s.o[i]; },
};

/** Height near the middle of (x, y) as a bump of width DROP: [[cell, share per square metre]] adding up to one. */
function bump(x, y, width) {
  const out = []; let sum = 0; const r = Math.ceil((3.5 * width) / H), ci = Math.floor(x / H), cj = Math.floor(y / H);
  for (let j = Math.max(0, cj - r); j <= Math.min(NY - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(NX - 1, ci + r); i++) {
    const f = Math.exp(-(((i + 0.5) * H - x) ** 2 + ((j + 0.5) * H - y) ** 2) / (2 * width * width)); out.push([(j + 1) * W + i + 1, f]); sum += f * H * H;
  }
  return out.map(([i, f]) => [i, f / sum]);
}
/** y ranges that stay open in the barrier. */
export function openings(p) {
  const mid = TALL / 2, w = p.slit / 200, d = p.apart / 200;
  return p.wall === 'one' ? [[mid - w, mid + w]] : p.wall === 'two' ? [[mid - d - w, mid - d + w], [mid + d - w, mid + d + w]] : null;
}
function shape(s) {   // which cells hold water, and how strongly the soft edges swallow in each direction
  const { p, o, u, v } = s; o.fill(0);
  const gaps = openings(p), wi = Math.floor(WALL_X / H), top = p.edges === 'soft' ? (3 * p.c * Math.log(1e4)) / (2 * SOFT * H) : 0;
  // values on cells (even places) and on the faces between them (odd places), growing with the square of the depth
  const ramp = (list, n) => { for (let q = 0; q <= 2 * n; q++) { const deep = Math.max(0, 1 - Math.min(q, 2 * n - q) / 2 / SOFT); list[q] = top * deep * deep; } }; ramp(s.softX, NX); ramp(s.softY, NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const y = (j + 0.5) * H, k = (j + 1) * W + i + 1;
    o[k] = gaps && (i === wi || i === wi + 1) && !gaps.some(([a, b]) => y > a && y < b) ? 0 : 1;
  }
  for (const [x, y] of s.drawn) { const r = Math.ceil(0.02 / H); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x / 100 + i * H, Y = y / 100 + j * H; if (Math.hypot(i, j) * H <= 0.02 && X > 0 && Y > 0 && X < WIDE && Y < TALL) o[cell(X, Y)] = 0; } }
  for (let k = 0; k < o.length; k++) if (!o[k]) u[k] = v[k] = s.fx[k] = s.fy[k] = 0;
}
function restartScreen(s) { s.sum.fill(0); s.sumFor = 0; s.from = s.t + (s.p.source === 'line' ? (SCREEN_X - SOURCE_X) / s.p.c * 1.25 : 0) + 2 / s.p.freq; }

/** Energy in cm^2 m^2 / s^2 per unit of surface mass. u and v are half a step apart, so the slopes use u now times u one step ago: that is the sum the scheme keeps exactly. */
export function energy({ u, v, o, p }) {
  let kin = 0, bend = 0; const k = (p.c * p.c) / (H * H), dt = (COURANT * H) / p.c, slope = (i, q) => { const d = u[q] - u[i]; return o[q] * d * (d - dt * (v[q] - v[i])); };
  for (let j = 1; j <= NY; j++) for (let i = j * W + 1, e = i + NX; i < e; i++) { kin += v[i] * v[i]; bend += o[i] * (slope(i, i + 1) + slope(i, i + W)); }
  return 0.5 * H * H * (kin + k * bend);
}
/** Brightness along the screen from the plain theory: every point of a slit sends out a round wave of the same strength and beat. */
export function theory(p) {
  const gaps = openings(p); if (!gaps || p.source !== 'line') return null;
  const k = (2 * Math.PI * p.freq) / p.c, D = SCREEN_X - WALL_X - 1.5 * H, out = new Float64Array(NY); let most = 0;
  for (let j = 0; j < NY; j++) {
    const y = (j + 0.5) * H; let re = 0, im = 0;
    for (const [a, b] of gaps) for (let q = 0; q < 24; q++) { const r = Math.hypot(D, y - (a + ((q + 0.5) / 24) * (b - a))); re += Math.cos(k * r) / Math.sqrt(r); im += Math.sin(k * r) / Math.sqrt(r); }
    out[j] = re * re + im * im; most = Math.max(most, out[j]);
  }
  return out.map((v) => v / most);
}

export default {
  id: 'waves', name: 'Wave Tank', clock: 's', first: () => 3, dt: (p) => (COURANT * H) / p.c, rate: () => 0.6,
  params: [
    { id: 'source', name: 'Waves come from', def: 'line', options: [{ id: 'line', name: 'A straight paddle' }, { id: 'point', name: 'A round paddle' }, { id: 'none', name: 'Only your drops' }] },
    { id: 'wall', name: 'Barrier', def: 'two', options: [{ id: 'none', name: 'None' }, { id: 'one', name: 'One opening' }, { id: 'two', name: 'Two openings' }] },
    { id: 'freq', name: 'Beats per second', unit: 'Hz', min: 0.5, max: 8, step: 0.1, def: 5, when: (p) => p.source !== 'none' }, { id: 'c', name: 'Wave speed', unit: 'm/s', min: 0.2, max: 1, step: 0.01, def: 0.5 },
    { id: 'slit', name: 'Width of an opening', unit: 'cm', min: 3, max: 60, step: 1, def: 6, when: (p) => p.wall !== 'none' }, { id: 'apart', name: 'Distance between openings', unit: 'cm', min: 8, max: 80, step: 1, def: 30, when: (p) => p.wall === 'two' },
    { id: 'edges', name: 'Edges of the tank', def: 'soft', options: [{ id: 'soft', name: 'Soft, waves leave' }, { id: 'hard', name: 'Hard, waves bounce' }] },
    { id: 'height', name: 'Height of the waves', unit: 'cm', min: 0.1, max: 2, step: 0.1, def: 1 }, { id: 'damp', name: 'Loss', unit: 'per s', min: 0, max: 2, step: 0.05, def: 0, help: 'How fast waves die down on their own.' },
  ],
  presets: [
    { id: 'two', name: 'Two Openings', params: {} }, { id: 'one', name: 'One Narrow Opening', params: { wall: 'one', slit: 6 } }, { id: 'wide', name: 'One Wide Opening', params: { wall: 'one', slit: 50, freq: 7 } },
    { id: 'pond', name: 'Quiet Pond', params: { source: 'none', wall: 'none', edges: 'hard' } }, { id: 'round', name: 'Round Waves', params: { source: 'point', wall: 'none' } },
  ],
  extra: { name: 'walls', cols: 2, max: 400, lo: [0, 0], hi: [240, 150] },
  fix(p) {
    const most = Math.floor((10 * p.c) / (CELLS_PER_WAVE * H)) / 10, notes = [];
    if (p.freq > most) { p.freq = most; notes.push(`Beats per second is held at ${most} Hz: at this wave speed shorter waves would be finer than the grid.`); }
    if (p.wall === 'two' && p.apart < p.slit + 3) { p.apart = p.slit + 3; notes.push(`The openings are ${p.apart} cm apart, or they would run into each other.`); }
    return notes;
  },
  init(p, seed, extra) {
    const n = W * (NY + 2), s = { p, t: 0, phase: 0, u: new Float32Array(n), v: new Float32Array(n), o: new Float32Array(n), softX: new Float64Array(2 * NX + 1), softY: new Float64Array(2 * NY + 1), fx: new Float32Array(n), fy: new Float32Array(n), drawn: (extra ?? []).slice(), paddle: bump(SOURCE_X, TALL / 2, 0.012), sum: new Float64Array(NY), base: 0, dropped: false };
    s.w = 2 * Math.PI * p.freq; shape(s); restartScreen(s);
    if (p.source === 'none') this.actions.drop(s, { x: 0.8, y: 0.6 });
    return s;
  },
  tune(s, p) { s.p = p; s.w = 2 * Math.PI * p.freq; shape(s); restartScreen(s); s.base = energy(s); },
  /**
   * Leapfrog. In the soft edges it is Grote and Sim's perfectly matched layer: a wave that runs into them slows down nowhere and only shrinks,
   * whatever its length. softX and softY are how fast it shrinks along each direction; fx and fy (on the faces right of and above a cell) keep the corners right.
   */
  step(s, dt) {
    const { u, v, o, fx, fy, softX, softY, p } = s, k = ((p.c * p.c) / (H * H)) * dt, inner = p.edges === 'soft' ? SOFT : 0, c2 = (p.c * p.c) / H;
    for (let j = 1; j <= NY; j++) {
      const b = softY[2 * j - 1], edgeRow = j <= inner || j > NY - inner;
      for (let i = j * W + 1, x = 1; x <= NX; i++, x++) {
        const c = u[i]; let push = k * (o[i - 1] * (u[i - 1] - c) + o[i + 1] * (u[i + 1] - c) + o[i - W] * (u[i - W] - c) + o[i + W] * (u[i + W] - c)), a = 0;
        if (edgeRow || x <= inner || x > NX - inner) { a = softX[2 * x - 1]; push += dt * ((fx[i] - fx[i - 1] + fy[i] - fy[i - W]) / H - a * b * c); a += b; }
        const loss = (dt * (a + p.damp)) / 2; v[i] = (o[i] * (v[i] * (1 - loss) + push)) / (1 + loss);
      }
    }
    s.phase += s.w * dt; sources[p.source](s, dt, Math.cos(s.phase) * Math.min(1, s.phase / (4 * Math.PI)));   // the paddle starts gently over two beats
    for (let j = 1; j <= NY; j++) for (let i = j * W + 1, e = i + NX; i < e; i++) u[i] += dt * v[i];
    if (inner) for (let j = 1; j <= NY; j++) {
      const edgeRow = j <= inner || j >= NY - inner, b = softY[2 * j - 1], bUp = softY[2 * j];
      for (let i = j * W + 1, x = 1; x <= NX; i++, x++) {
        if (!edgeRow && x === inner + 1) { i += NX - 2 * inner - 1; x += NX - 2 * inner - 1; }   // nothing to do in the middle
        const half = dt / 2, mid = u[i] - half * v[i], a = softX[2 * x - 1], aRight = softX[2 * x];
        fx[i] = (fx[i] * (1 - aRight * half) + dt * c2 * (b - aRight) * o[i] * o[i + 1] * (u[i + 1] - half * v[i + 1] - mid)) / (1 + aRight * half);
        fy[i] = (fy[i] * (1 - bUp * half) + dt * c2 * (a - bUp) * o[i] * o[i + W] * (u[i + W] - half * v[i + W] - mid)) / (1 + bUp * half);
      }
    }
    s.t += dt;
    if (p.source !== 'none' && s.t > s.from) { const at = cell(SCREEN_X, 0); for (let j = 0; j < NY; j++) s.sum[j] += u[at + j * W] ** 2 * dt; s.sumFor += dt; }
  },
  actions: {
    drop(s, { x, y }) { for (const [i, f] of bump(x, y, DROP)) s.u[i] -= 1.5 * f * 2 * Math.PI * DROP * DROP * s.o[i]; s.base = energy(s); s.dropped = true; },
    wall(s, { x, y }) { if (s.drawn.length >= 400) return false; s.drawn.push([x * 100, y * 100]); shape(s); s.base = energy(s); return true; },
    clear(s) { s.drawn = []; shape(s); s.base = energy(s); },
  },
  keep: (s) => (s.drawn.length ? s.drawn.map((r) => [...r]) : null),
  measure(s) {
    const { p } = s, on = p.source !== 'none', still = !on && p.edges === 'hard'; let most = 0; for (const h of s.u) if (h > most) most = h;
    return { t: s.t, wavelength: on ? (100 * p.c) / p.freq : null, crest: most, probe: s.u[cell(1.5, TALL / 2)], energy: !on && s.base ? energy(s) / s.base : null, courant: COURANT, fringe: on && p.wall === 'two' && p.c / p.freq < p.apart / 100 ? (Math.asin((100 * p.c) / p.freq / p.apart) * 180) / Math.PI : null, still };
  },
  measures: [
    { id: 't', name: 'Time', unit: 's', digits: 4 }, { id: 'wavelength', name: 'Wavelength', unit: 'cm', digits: 3 }, { id: 'fringe', name: 'First bright side beam at', unit: '°', digits: 3 }, { id: 'crest', name: 'Highest crest', unit: 'cm', digits: 3 },
    { id: 'energy', name: 'Energy left of the last drop', digits: 5 }, { id: 'courant', name: 'Courant number, stable under 0.707', digits: 2 },
  ],
  charts: [{ id: 'screen', name: 'Brightness along the far side', profile: true }, { id: 'probe', name: 'Height at a spot past the barrier', unit: 'cm', least: 0.4, series: [{ id: 'probe', name: 'Height' }] }],
  profile(s) {
    const skip = s.p.edges === 'soft' ? SOFT : 0, part = (a) => Array.from(a).slice(skip, NY - skip), t = theory(s.p), sum = part(s.sum), most = Math.max(...sum), y = [];   // the soft edges swallow waves, so they are left out
    const x = part(Array.from({ length: NY }, (_, j) => (j + 0.5) * H * 100)); if (most > 0) y.push({ name: 'This tank', values: sum.map((v) => v / most) }); if (t) y.push({ name: 'Theory', values: part(t), dashed: true, slot: 1 });
    return { x, y, xName: 'cm across the tank', yName: 'Brightest is 1', note: s.p.source === 'none' ? 'Needs a paddle.' : most > 0 ? '' : 'Filling up: it starts once the waves have arrived.' };
  },
};
