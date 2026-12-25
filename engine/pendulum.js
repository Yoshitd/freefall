// Many double pendulums that start almost alike. Angles from straight down, in radians; metres, seconds, kilograms.
const RAD = Math.PI / 180, TRAIL = 260, TRAIL_EVERY = 4;
const SHADOW = 1e-8, SHADOW_EVERY = 50;   // a hidden near-copy, pulled back to this distance every so many steps, measures how fast gaps grow

const a1 = (q, a, b, u, v) => { const { m1, m2, l1, l2, g } = q, d = a - b;
  return (-g * (2 * m1 + m2) * Math.sin(a) - m2 * g * Math.sin(a - 2 * b) - 2 * Math.sin(d) * m2 * (v * v * l2 + u * u * l1 * Math.cos(d))) / (l1 * (2 * m1 + m2 - m2 * Math.cos(2 * d))); };
const a2 = (q, a, b, u, v) => { const { m1, m2, l1, l2, g } = q, d = a - b, M = m1 + m2;
  return (2 * Math.sin(d) * (u * u * l1 * M + g * M * Math.cos(a) + v * v * l2 * m2 * Math.cos(d))) / (l2 * (2 * m1 + m2 - m2 * Math.cos(2 * d))); };

/** One Runge-Kutta step of [a, b, u, v] stored at offset i of z. */
function rk4(q, z, i, h) {
  const a = z[i], b = z[i + 1], u = z[i + 2], v = z[i + 3], k = h / 2;
  const u1 = u, v1 = v, p1 = a1(q, a, b, u, v), r1 = a2(q, a, b, u, v);
  const u2 = u + k * p1, v2 = v + k * r1, A2 = a + k * u1, B2 = b + k * v1, p2 = a1(q, A2, B2, u2, v2), r2 = a2(q, A2, B2, u2, v2);
  const u3 = u + k * p2, v3 = v + k * r2, A3 = a + k * u2, B3 = b + k * v2, p3 = a1(q, A3, B3, u3, v3), r3 = a2(q, A3, B3, u3, v3);
  const u4 = u + h * p3, v4 = v + h * r3, A4 = a + h * u3, B4 = b + h * v3, p4 = a1(q, A4, B4, u4, v4), r4 = a2(q, A4, B4, u4, v4);
  z[i] = a + (h / 6) * (u1 + 2 * u2 + 2 * u3 + u4); z[i + 1] = b + (h / 6) * (v1 + 2 * v2 + 2 * v3 + v4);
  z[i + 2] = u + (h / 6) * (p1 + 2 * p2 + 2 * p3 + p4); z[i + 3] = v + (h / 6) * (r1 + 2 * r2 + 2 * r3 + r4);
}
export function energyOf(q, z, i = 0) {
  const { m1, m2, l1, l2, g } = q, a = z[i], b = z[i + 1], u = z[i + 2], v = z[i + 3];
  return 0.5 * (m1 + m2) * (l1 * u) ** 2 + 0.5 * m2 * (l2 * v) ** 2 + m2 * l1 * l2 * u * v * Math.cos(a - b) - (m1 + m2) * g * l1 * Math.cos(a) - m2 * g * l2 * Math.cos(b);
}
/** Where the two bobs of copy c are, y up. */
export const bobs = ({ p, z }, c) => { const i = 4 * c, x = p.l1 * Math.sin(z[i]), y = -p.l1 * Math.cos(z[i]); return [x, y, x + p.l2 * Math.sin(z[i + 1]), y - p.l2 * Math.cos(z[i + 1])]; };
/** The two slow swings of a small double pendulum: angular frequencies, fast one first, and the ratio b/a of each. */
export function smallSwings({ m1, m2, l1, l2, g }) {
  const M = m1 + m2, A = m1 * l1 * l2, B = -M * g * (l1 + l2), C = M * g * g, root = Math.sqrt(B * B - 4 * A * C);
  return [(-B + root) / (2 * A), (-B - root) / (2 * A)].map((w2) => ({ w: Math.sqrt(w2), ratio: (M * (g - w2 * l1)) / (m2 * l2 * w2) }));
}

/** Steps are split evenly for all copies alike, so that a turn of the fastest one is always followed closely. */
function splits({ z, quick }, dt) {
  let fast = 0; for (let i = 0; i < z.length; i += 4) fast = Math.max(fast, Math.abs(z[i + 2]) + Math.abs(z[i + 3]));
  return Math.ceil((dt * (fast + quick)) / 0.03);
}
function mark(s) {
  s.quick = smallSwings(s.p)[0].w || 0;
  const span = 2 * s.p.g * ((s.p.m1 + s.p.m2) * s.p.l1 + s.p.m2 * s.p.l2);
  s.base = { E: energyOf(s.p, s.z), span };
  s.shadow = Float64Array.of(s.z[0] + SHADOW, s.z[1], s.z[2], s.z[3]); s.grown = 0; s.grownFor = 0;
}

export default {
  id: 'pendulum', name: 'Double Pendulum', clock: 's', first: () => 5, dt: () => 1 / 500, rate: () => 1,
  params: [
    { id: 'a1', name: 'Start angle, upper arm', unit: '°', min: -180, max: 180, step: 1, def: 120, restart: true }, { id: 'a2', name: 'Start angle, lower arm', unit: '°', min: -180, max: 180, step: 1, def: 100, restart: true },
    { id: 'copies', name: 'Copies', min: 1, max: 200, step: 1, def: 40, restart: true }, { id: 'gap', name: 'Gap between copies', unit: '°', min: 1e-9, max: 1, step: 1e-9, def: 1e-3, log: true, restart: true, help: 'Each copy starts this much further round than the one before.' },
    { id: 'g', name: 'Gravity', unit: 'm/s²', min: 0, max: 25, step: 0.01, def: 9.81, help: 'Earth 9.81, Mars 3.71, Moon 1.62.' },
    { id: 'l1', name: 'Upper arm', unit: 'm', min: 0.2, max: 2, step: 0.05, def: 1, restart: true }, { id: 'l2', name: 'Lower arm', unit: 'm', min: 0.2, max: 2, step: 0.05, def: 1, restart: true },
    { id: 'm1', name: 'Upper weight', unit: 'kg', min: 0.1, max: 10, step: 0.1, def: 1, restart: true }, { id: 'm2', name: 'Lower weight', unit: 'kg', min: 0.1, max: 10, step: 0.1, def: 1, restart: true },
  ],
  presets: [
    { id: 'chaos', name: 'High Drop', params: {} }, { id: 'calm', name: 'Small Swing', params: { a1: 10, a2: 14, copies: 40 } }, { id: 'top', name: 'From The Top', params: { a1: 180, a2: 179, gap: 1e-6 } },
    { id: 'hair', name: 'A Billionth Of A Degree', params: { gap: 1e-9, copies: 20 } }, { id: 'heavy', name: 'Heavy Lower Weight', params: { m2: 8, l2: 0.6 } },
  ],
  fix(p) { p.copies = Math.round(p.copies); return []; },
  init(p) {
    const z = new Float64Array(4 * p.copies); for (let c = 0; c < p.copies; c++) { z[4 * c] = (p.a1 + c * p.gap) * RAD; z[4 * c + 1] = p.a2 * RAD; }
    const s = { p, t: 0, z, count: 0, trails: [0, 1].map(() => ({ x: new Float32Array(TRAIL), y: new Float32Array(TRAIL), at: 0, len: 0 })) };
    mark(s); return s;
  },
  tune(s, p) { const g = s.p.g; s.p = p; if (g !== p.g) mark(s); },
  step(s, dt) {
    const { p, z } = s, n = splits(s, dt), h = dt / n;
    for (let k = 0; k < n; k++) { for (let i = 0; i < z.length; i += 4) rk4(p, z, i, h); rk4(p, s.shadow, 0, h); }
    s.t += dt; s.count++;
    if (s.count % SHADOW_EVERY === 0) {
      let d = 0; for (let k = 0; k < 4; k++) d += (s.shadow[k] - z[k]) ** 2;
      d = Math.sqrt(d); s.grown += Math.log(d / SHADOW); s.grownFor += SHADOW_EVERY * dt;
      for (let k = 0; k < 4; k++) s.shadow[k] = z[k] + ((s.shadow[k] - z[k]) * SHADOW) / d;
    }
    if (s.count % TRAIL_EVERY === 1) for (const [k, c] of [[0, 0], [1, p.copies - 1]]) { const b = bobs(s, c), q = s.trails[k]; q.x[q.at] = b[2]; q.y[q.at] = b[3]; q.at = (q.at + 1) % TRAIL; q.len = Math.min(TRAIL, q.len + 1); }
  },
  measure(s) {
    const [, , x0, y0] = bobs(s, 0), n = s.p.copies; let sum = 0;
    for (let c = 1; c < n; c++) { const b = bobs(s, c); sum += Math.hypot(b[2] - x0, b[3] - y0); }
    const rate = s.grownFor >= 5 ? s.grown / s.grownFor : null;
    return { t: s.t, apart: n > 1 ? sum / (n - 1) : null, energy: s.base.span ? Math.abs(energyOf(s.p, s.z) - s.base.E) / s.base.span : null, rate, doubling: rate > 0.15 ? Math.LN2 / rate : null };
  },
  measures: [
    { id: 't', name: 'Time', unit: 's', digits: 4 }, { id: 'apart', name: 'Distance between copies', unit: 'm', digits: 3 }, { id: 'rate', name: 'Growth rate of a tiny gap', unit: 'per s', digits: 3 },
    { id: 'doubling', name: 'A tiny gap doubles every', unit: 's', digits: 3 }, { id: 'energy', name: 'Energy drift', digits: 2 },
  ],
  charts: [
    { id: 'apart', name: 'Average distance from the first copy', unit: 'm', log: true, floor: 1e-13, series: [{ id: 'apart', name: 'Distance' }] },
    { id: 'energy', name: 'Energy drift of the first copy', log: true, floor: 1e-17, series: [{ id: 'energy', name: 'Drift' }] },
  ],
  note: (s) => (s.grownFor < 5 ? 'The growth rate appears after 5 seconds. It settles slowly, so give it a minute.' : ''),
};
