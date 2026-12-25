// The data shapes every experiment shares, and the one place where outside input becomes a setup.

/**
 * @typedef {{id:string, name:string, unit?:string, min:number, max:number, step:number, def:number, log?:boolean, restart?:boolean, forgets?:boolean, help?:string, when?:(p:object)=>boolean}} NumberParam
 * @typedef {{id:string, name:string, options:{id:string, name:string, sets?:object}[], def:string, restart?:boolean, help?:string, when?:(p:object)=>boolean}} ChoiceParam
 * @typedef {{id:string, name:string, flag:true, def:boolean, restart?:boolean, help?:string, when?:(p:object)=>boolean}} FlagParam
 *   restart: a change starts the run again; without it the change applies to the running state. forgets: a change also drops what was added by hand. when: only shown while true.
 *
 * @typedef {{id:string, name:string, unit?:string, digits?:number}} Measure   one number on screen
 * @typedef {{id:string, name:string, unit?:string, log?:boolean, floor?:number, least?:number, series:{id:string, name:string}[]}} TraceChart   measures against time; least: smallest height of its y axis when that is not a log scale
 * @typedef {{id:string, name:string, profile:true}} ProfileChart   exp.profile(state, id) -> {x, y:[{name, values, bars?}], xName, yName, note?}
 *
 * @typedef {object} Experiment   pure: no DOM, same setup and seed give the same run
 * @property {string} id
 * @property {string} name
 * @property {(NumberParam|ChoiceParam|FlagParam)[]} params
 * @property {{id:string, name:string, params:object}[]} presets
 * @property {{name:string, cols:number, max:number, lo:number[], hi:number[]}} [extra]   rows of numbers a person adds by hand (planets, points, walls)
 * @property {string} clock   name of the unit of state.t, e.g. 's' or 'years'
 * @property {(p:object)=>number} dt   length of one step in that unit
 * @property {(p:object)=>number} first   the shortest time axis a chart shows, in that unit
 * @property {(p:object)=>number} rate   units per real second at speed 1
 * @property {(p:object)=>string[]} [fix]   changes values that do not work together, returns a sentence for each
 * @property {(p:object, seed:number, extra:number[][]|null)=>object} init   the state; has t, and done when a run has an end
 * @property {(s:object, dt:number)=>void} step
 * @property {boolean} [fresh]   a run that ended starts again with a new seed
 * @property {(s:object, p:object)=>void} [tune]   applies changed parameters to a running state
 * @property {(s:object)=>object} measure   numbers by id; null means it does not apply now
 * @property {Measure[]} measures
 * @property {(TraceChart|ProfileChart)[]} charts
 * @property {Object<string,(s:object, a:object)=>any>} [actions]   what a person can do to a running state
 * @property {(s:object)=>number[][]|null} [keep]   rows for setup.extra as they are now
 * @property {(s:object)=>string} [note]   a plain sentence when the numbers need care, else ''
 *
 * @typedef {{id:string, params:object, seed:number, extra:number[][]|null}} Setup
 */

export const kindOf = (d) => (d.options ? 'choice' : d.flag ? 'flag' : 'number');
export const defaults = (exp) => Object.fromEntries(exp.params.map((d) => [d.id, d.def]));
export const shows = (d, p) => !d.when || d.when(p);

const num = (x) => (typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN);

/** One value from outside, checked against its definition. {value, note}; note is '' when it was taken as given. */
export function parseValue(d, raw) {
  switch (kindOf(d)) {
    case 'choice': {
      const o = d.options.find((x) => x.id === raw);
      return o ? { value: o.id, note: '' } : { value: d.def, note: `${d.name} cannot be “${String(raw).slice(0, 40)}”, so it stays ${d.options.find((x) => x.id === d.def).name}.` };
    }
    case 'flag': {
      const v = { true: true, false: false, 1: true, 0: false }[String(raw)];
      return v === undefined ? { value: d.def, note: `${d.name} can only be on or off.` } : { value: v, note: '' };
    }
    default: {
      const v = num(raw);
      if (!Number.isFinite(v)) return { value: d.def, note: `${d.name} needs a number, so it stays ${d.def}.` };
      const c = Math.min(d.max, Math.max(d.min, v)), unit = d.unit ? ` ${d.unit}` : '';
      return { value: c, note: c === v ? '' : `${d.name} was ${+v.toPrecision(6)}. The ${v > c ? 'most' : 'least'} here is ${c}${unit}.` };
    }
  }
}

function parseRows(exp, rows) {
  const x = exp.extra;
  if (!x || !Array.isArray(rows)) return null;
  const good = rows.filter((r) => Array.isArray(r) && r.length === x.cols && r.every((v) => Number.isFinite(v))).slice(0, x.max)
    .map((r) => r.map((v, i) => Math.min(x.hi[i], Math.max(x.lo[i], v))));
  return good.length ? good : null;
}

/** Anything (a saved entry, pasted text, Claude's answer) to a setup that is safe to run. `notes` says what was changed. */
export function parseSetup(exp, raw = {}) {
  const notes = [], params = defaults(exp), given = raw.params && typeof raw.params === 'object' ? raw.params : {};
  for (const id of Object.keys(given)) if (!exp.params.some((d) => d.id === id)) notes.push(`${exp.name} has no setting called “${id.slice(0, 40)}”.`);
  for (const d of exp.params) if (kindOf(d) === 'choice' && d.id in given) Object.assign(params, d.options.find((o) => o.id === given[d.id])?.sets);
  for (const d of exp.params) if (d.id in given) { const { value, note } = parseValue(d, given[d.id]); params[d.id] = value; if (note) notes.push(note); }
  notes.push(...(exp.fix?.(params) ?? []));
  const seed = num(raw.seed);
  return { setup: { id: exp.id, params, seed: Number.isInteger(seed) && seed >= 0 && seed < 1e9 ? seed : 1, extra: parseRows(exp, raw.extra) }, notes };
}

/** 'freefall orbits gravity=0.5 system=suns seed=7 bodies=1,0,0,0,0/...' ; only what differs from the defaults. */
export function toText(exp, { params, seed, extra }) {
  const parts = ['freefall', exp.id];
  const sets = Object.assign({}, ...exp.params.filter((d) => d.options).map((d) => d.options.find((o) => o.id === params[d.id])?.sets));
  for (const d of exp.params) if (params[d.id] !== (sets[d.id] ?? d.def)) parts.push(`${d.id}=${params[d.id]}`);
  if (seed !== 1) parts.push(`seed=${seed}`);
  if (extra) parts.push(`${exp.extra.name}=${extra.map((r) => r.map((v) => +v.toPrecision(8)).join(',')).join('/')}`);
  return parts.join(' ');
}

/** Reads such a text back. {exp, setup, notes} or {error}. */
export function fromText(list, text) {
  const [word, id, ...rest] = String(text).trim().split(/\s+/);
  if (word !== 'freefall') return { error: 'That is not a Freefall setup. A setup starts with the word freefall.' };
  const exp = list.find((e) => e.id === id);
  if (!exp) return { error: `Freefall has no experiment called “${String(id ?? '').slice(0, 40)}”.` };
  const raw = { params: {} };
  for (const part of rest) {
    const at = part.indexOf('='); if (at < 1) continue;
    const key = part.slice(0, at), value = part.slice(at + 1);
    if (key === 'seed') raw.seed = value;
    else if (key === exp.extra?.name) raw.extra = value.split('/').map((r) => r.split(',').map(num));
    else raw.params[key] = value;
  }
  return { exp, ...parseSetup(exp, raw) };
}
