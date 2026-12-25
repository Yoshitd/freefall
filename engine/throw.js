// A ball thrown through air. Metres, seconds, kilograms. Air pushes back with half rho Cd A v^2.
export const WORLDS = {
  earth: { name: 'Earth', g: 9.81, air: 1.225 },
  moon: { name: 'Moon', g: 1.62, air: 0 },
  mars: { name: 'Mars', g: 3.71, air: 0.020 },
  jupiter: { name: 'Jupiter', g: 24.79, air: 0.16 },   // at the 1 bar level: hydrogen and helium near 165 K
};
const RAD = Math.PI / 180, KEEP = 8, POINTS = 420;

/** Gravity g and drag factor k (deceleration is k v^2) for these parameters. */
export function forces(p) {
  const w = WORLDS[p.world], area = Math.PI * (p.size / 200) ** 2;
  return { g: w.g * p.gravity, k: p.drag ? (0.5 * w.air * p.cd * area) / p.mass : 0 };
}
// Drag on a light, wide ball is stiff: at 100 m/s it slows within microseconds, then sinks for minutes. So no step of fixed length is safe.
// Dormand and Prince's pair of orders 5 and 4 gives an error for each step, and the step length follows from it.
const A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
const E = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40], TOLERANCE = 1e-9, U = new Float64Array(7), V = new Float64Array(7), AX = new Float64Array(7), AY = new Float64Array(7);

/** One step of b = [x, y, vx, vy]: {b, error}, where an error up to 1 is good enough. */
function stride([x, y, vx, vy], { g, k }, h) {
  let X = 0, Y = 0, u = vx, v = vy;
  for (let i = 0; i < 7; i++) {
    X = Y = 0; u = vx; v = vy; for (let j = 0; j < i; j++) { const q = h * A[i][j]; X += q * U[j]; Y += q * V[j]; u += q * AX[j]; v += q * AY[j]; }
    const drag = k * Math.hypot(u, v); U[i] = u; V[i] = v; AX[i] = -drag * u; AY[i] = -g - drag * v;
  }
  let ex = 0, ey = 0, eu = 0, ev = 0; for (let i = 0; i < 7; i++) { ex += E[i] * U[i]; ey += E[i] * V[i]; eu += E[i] * AX[i]; ev += E[i] * AY[i]; }
  const fast = Math.max(Math.hypot(vx, vy), Math.hypot(u, v), 1e-3), size = TOLERANCE * fast;
  return { b: [x + X, y + Y, u, v], error: h * Math.max(Math.hypot(eu, ev) / size, Math.hypot(ex, ey) / (size + TOLERANCE)) };
}
/**
 * Flies b for `span` seconds, or until it is on the ground. {b, t, down, top}
 * cap is the longest step allowed (for drawing); each(b) is called after every step.
 */
export function travel(b, f, span, cap = span, each) {
  const limit = f.k > 0 ? Math.sqrt(f.g / f.k) : Infinity; let t = 0, top = b[1], h = Math.min(cap, span, 0.05 / (f.k * Math.hypot(b[2], b[3]) + 1e-9));
  while (t < span) {
    const left = span - t;
    // Sinking straight down at its fastest: from here on the rest is a straight line, however long it takes.
    if (b[3] < 0 && Math.abs(b[2]) < 1e-9 * limit && Math.abs(b[3] + limit) < 1e-9 * limit) {
      const wait = Math.min(left, b[1] / limit), down = wait === b[1] / limit; b = [b[0] + (b[2] / (f.k * limit)) * -Math.expm1(-f.k * limit * wait), down ? 0 : b[1] - limit * wait, b[2] * Math.exp(-f.k * limit * wait), -limit]; each?.(b); return { b, t: t + wait, down, top };
    }
    const s = Math.min(h, left), { b: c, error } = stride(b, f, s);
    if (!(error <= 1)) { h = s * (error < 1e6 ? Math.max(0.1, 0.9 * error ** -0.2) : 0.1); continue; }
    if (b[3] > 0 && c[3] <= 0) { let lo = 0, hi = s; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (stride(b, f, m).b[3] > 0) lo = m; else hi = m; } top = Math.max(top, stride(b, f, hi).b[1]); }
    if (c[1] <= 0) { let lo = 0, hi = s; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (stride(b, f, m).b[1] > 0) lo = m; else hi = m; } b = stride(b, f, hi).b; b[1] = 0; each?.(b); return { b, t: t + hi, down: true, top }; }
    b = c; t = s === left ? span : t + s; top = Math.max(top, b[1]); each?.(b); h = Math.min(cap, Math.max(h, s * Math.min(5, 0.9 * Math.max(error, 1e-4) ** -0.2)));
    if (error > 0.5) h = Math.min(h, s);
  }
  return { b, t, down: false, top };
}
/** Where a ball is after h seconds. It stops on the ground. */
export const fly = (b, f, h) => travel(b, f, h).b;

const launch = (p, angle = p.angle) => [0, p.height, p.speed * Math.cos(angle * RAD), p.speed * Math.sin(angle * RAD)];

/** A whole flight at once, drawn with about `parts` pieces or more. {x, y, range, top, time, speed} */
export function solve(p, angle = p.angle, parts = 160) {
  const f = forces(p), b = launch(p, angle), x = [b[0]], y = [b[1]], free = (b[3] + Math.sqrt(b[3] ** 2 + 2 * f.g * p.height)) / f.g;   // free: its time without air
  const r = travel(b, f, Infinity, Math.max(free / parts, 1e-6), (c) => { x.push(c[0]); y.push(c[1]); });
  return { x, y, range: r.b[0], top: r.top, time: r.t, speed: Math.hypot(r.b[2], r.b[3]) };
}
/** The angle that throws furthest: a look every 3 degrees, then golden section. */
export function bestAngle(p) {
  const far = (a) => solve(p, a, 12).range; let at = 0, most = -1;
  for (let a = 0; a <= 90; a += 3) { const r = far(a); if (r > most) { most = r; at = a; } }
  let lo = Math.max(0, at - 3), hi = Math.min(90, at + 3); const q = (Math.sqrt(5) - 1) / 2;
  let c = hi - q * (hi - lo), d = lo + q * (hi - lo), fc = far(c), fd = far(d);
  while (hi - lo > 0.01) if (fc > fd) { hi = d; d = c; fd = fc; c = hi - q * (hi - lo); fc = far(c); } else { lo = c; c = d; fc = fd; d = lo + q * (hi - lo); fd = far(d); }
  const angle = (lo + hi) / 2; return { angle, range: solve(p, angle).range };
}

/** What a throw was made with, in a few words. */
const label = (p) => `${WORLDS[p.world].name}${p.gravity !== 1 ? ` ×${p.gravity}` : ''}, ${p.angle}°${WORLDS[p.world].air && !p.drag ? ', no air' : ''}`;
function begin(s) {
  const plan = solve(s.p); s.plan = plan; s.t = 0; s.done = false; s.count = 0;
  s.every = Math.max(1, Math.ceil((plan.time * 240) / POINTS));
  s.now = { b: launch(s.p), x: [0], y: [s.p.height], label: label(s.p), top: s.p.height };
  s.best = bestAngle(s.p);
}

export default {
  id: 'throw', name: 'Throw', clock: 's', first: () => 2, dt: () => 1 / 240, rate: () => 1,
  params: [
    { id: 'world', name: 'World', def: 'earth', options: Object.entries(WORLDS).map(([id, w]) => ({ id, name: w.name })) },
    { id: 'speed', name: 'Speed', unit: 'm/s', min: 1, max: 100, step: 0.5, def: 25 }, { id: 'angle', name: 'Angle', unit: '°', min: 0, max: 90, step: 0.5, def: 45 },
    { id: 'drag', name: 'Air resistance', flag: true, def: true, help: 'The Moon has no air, so this changes nothing there.' },
    { id: 'gravity', name: 'Gravity', unit: '×', min: 0.1, max: 4, step: 0.05, def: 1, help: 'Against the real pull of the chosen world.' }, { id: 'height', name: 'Height of the hand', unit: 'm', min: 0, max: 50, step: 0.1, def: 1.5 },
    { id: 'mass', name: 'Mass of the ball', unit: 'kg', min: 0.002, max: 20, step: 0.001, def: 0.43, log: true }, { id: 'size', name: 'Width of the ball', unit: 'cm', min: 1, max: 60, step: 0.1, def: 22 },
    { id: 'cd', name: 'Drag number', min: 0.05, max: 1.5, step: 0.01, def: 0.47, help: '0.47 is a smooth ball, about 1.1 a flat plate.' },
  ],
  presets: [
    { id: 'football', name: 'Football', params: {} }, { id: 'shot', name: 'Shot Put', params: { mass: 7.26, size: 12, speed: 14, height: 2 } }, { id: 'pong', name: 'Table Tennis Ball', params: { mass: 0.0027, size: 4, speed: 20 } },
    { id: 'moon', name: 'On The Moon', params: { world: 'moon' } }, { id: 'mars', name: 'On Mars', params: { world: 'mars' } }, { id: 'jupiter', name: 'On Jupiter', params: { world: 'jupiter' } },
  ],
  init(p) { const s = { p, t: 0, past: [] }; begin(s); return s; },
  /** A change throws again with the new values. Throws that landed stay; one still in the air is dropped. */
  tune(s, p) { s.p = p; begin(s); },
  step(s, dt) {
    const { now } = s, r = travel(now.b, forces(s.p), dt); now.b = r.b; now.top = Math.max(now.top, r.top); s.t += r.t;
    if (r.down) {
      s.done = true; now.x.push(r.b[0]); now.y.push(0);
      s.past = [...s.past, { x: now.x, y: now.y, label: now.label, range: r.b[0], top: now.top, time: s.t }].slice(-KEEP);
    } else if (++s.count % s.every === 0) { now.x.push(r.b[0]); now.y.push(r.b[1]); }
  },
  actions: {
    again(s) { begin(s); }, clear(s) { s.past = []; begin(s); },
  },
  measure(s) {
    const [x, y, vx, vy] = s.now.b, f = forces(s.p);
    return { t: s.t, x, y, speed: Math.hypot(vx, vy), range: s.done ? x : null, top: s.now.top, expect: s.plan?.range ?? null, best: s.best?.angle ?? null, bestRange: s.best?.range ?? null, limit: f.k > 0 ? Math.sqrt(f.g / f.k) : null };
  },
  measures: [
    { id: 't', name: 'Time in the air', unit: 's', digits: 4 }, { id: 'range', name: 'Landed at', unit: 'm', digits: 4 }, { id: 'top', name: 'Highest so far', unit: 'm', digits: 4 }, { id: 'speed', name: 'Speed', unit: 'm/s', digits: 4 },
    { id: 'best', name: 'Best angle for these values', unit: '°', digits: 3 }, { id: 'bestRange', name: 'It would reach', unit: 'm', digits: 4 }, { id: 'limit', name: 'Fastest it can fall', unit: 'm/s', digits: 4 },
  ],
  charts: [{ id: 'speed', name: 'Speed', unit: 'm/s', least: 5, series: [{ id: 'speed', name: 'Speed' }] }, { id: 'y', name: 'Height', unit: 'm', least: 2, series: [{ id: 'y', name: 'Height' }] }],
};
