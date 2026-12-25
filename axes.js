// What a chart's axes cover. No DOM.
import { ticks } from './fmt.js';

const usable = (v, d) => v !== null && Number.isFinite(v) && (!d.log || v > 0);
/** Least and greatest value of several data sets, so that two charts can share one scale. d.least is the smallest height a linear axis may have. */
export function rangeOf(all) {
  let lo = Infinity, hi = -Infinity; const d = all[0], least = d.least ?? 0;
  for (const q of all) for (const s of q.y) for (const v of s.values) if (usable(v, q)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (lo > hi) return d.log ? [1e-3, 1] : [0, least || 1];
  if (d.log) { const from = Math.floor(Math.log10(Math.max(lo, d.floor ?? 0)) + 1e-9); return [10 ** from, 10 ** Math.max(from + 1, Math.ceil(Math.log10(hi) - 1e-9))]; }
  const positive = lo >= 0; if (lo > 0 && lo < 0.6 * hi) lo = 0;
  const want = Math.max(least, 1e-3 * Math.abs(hi)) || 1; if (hi - lo < want) { const mid = (lo + hi) / 2; lo = mid - want / 2; hi = mid + want / 2; if (positive && lo < 0) { lo = 0; hi = want; } }
  const step = ticks(lo, hi, 3), gap = step.length > 1 ? step[1] - step[0] : hi - lo; return [Math.floor(lo / gap + 1e-9) * gap, Math.ceil(hi / gap - 1e-9) * gap];
}
/** From the first x to the last, but never less than `least`, so that a run that has just begun has a real time axis. */
export const spanOf = (x, least) => { const from = x[0] ?? 0; return [from, Math.max(x[x.length - 1] ?? from, from + least)]; };
/** Ticks for x. Never closer together than one step (`grain`), and on whole steps while those can still be told apart. */
export function stepTicks(lo, hi, n, grain = 0) {
  const whole = (v) => Math.abs(v / grain - Math.round(v / grain)) < 1e-6;
  for (let k = n; ; k--) { const all = ticks(lo, hi, k), gap = all.length > 1 ? all[1] - all[0] : Infinity; if (!grain || gap >= 20 * grain || (gap >= grain * 0.999 && all.every(whole))) return all; if (k === 1) return all.filter(whole); }
}
export { usable };
