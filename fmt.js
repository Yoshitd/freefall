// Numbers as text. No DOM.
/** 0.0123 with 3 digits is '0.0123'; far from 1 it is written 1.2e-9; digits null means a count. */
export function fmt(v, digits = 3) {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  if (v === 0) return '0';
  if (digits === null) return String(Math.round(v));
  const a = Math.abs(v);
  if (a < 1e-3 || a >= 1e6) return v.toExponential(Math.max(0, Math.min(digits, 3) - 1)).replace('e+', 'e').replace('-', v < 0 ? '−' : '-');
  const whole = Math.floor(Math.log10(a)) + 1, s = whole >= digits ? String(Math.round(v)) : v.toFixed(Math.max(0, digits - Math.max(whole, 1) + (whole < 1 ? 1 - whole : 0)));
  return s.replace('-', '−');
}
export const withUnit = (v, digits, unit) => (v === null || v === undefined ? '–' : `${fmt(v, digits)}${unit ? (unit === '°' || unit === '%' || unit === '×' ? unit : ` ${unit}`) : ''}`);

/** Round tick values covering lo..hi, about n of them. */
export function ticks(lo, hi, n = 4) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw * 0.999), out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
  return out;
}
export const tickText = (v) => (v !== 0 && (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) ? v.toExponential(0).replace('e+', 'e') : String(+v.toPrecision(6)));
