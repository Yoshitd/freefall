// One running experiment: fixed steps, whatever the screen does. No DOM.
import { defaults, parseSetup } from './schema.js';

const LONGEST_FRAME = 0.1;   // seconds of real time one frame may ask for; the rest is dropped, so a slow device slows time
const CHART_POINTS = 480;

/** Values against time for a whole run. When full, every second point goes and later points come half as often. */
export class Trace {
  constructor(ids) { this.ids = ids; this.clear(); }
  clear() { this.t = []; this.y = Object.fromEntries(this.ids.map((id) => [id, []])); this.every = 1; this.skip = 0; }
  push(t, m) {
    if (this.skip++ % this.every) return;
    this.t.push(t); for (const id of this.ids) this.y[id].push(m[id] ?? null);
    if (this.t.length < CHART_POINTS) return;
    const thin = (a) => a.filter((_, i) => i % 2 === 0);
    this.t = thin(this.t); for (const id of this.ids) this.y[id] = thin(this.y[id]);
    this.every *= 2;
  }
}

export class Run {
  /** @param {import('./schema.js').Experiment} exp @param {import('./schema.js').Setup} setup */
  constructor(exp, setup) {
    this.exp = exp;
    this.setup = { id: exp.id, seed: 1, extra: null, ...setup, params: { ...defaults(exp), ...setup?.params } };
    this.trace = new Trace([...new Set(exp.charts.flatMap((c) => (c.profile ? [] : c.series.map((s) => s.id))))]);
    this.reset();
  }

  reset() {
    this.state = this.exp.init(this.setup.params, this.setup.seed, this.setup.extra);
    this.owed = 0; this.trace.clear(); this.record();   // owed: seconds of real time still to be covered
  }

  /** Starts over once a run has come to its end. Experiments with chance in them get new chances. */
  again() {
    if (this.exp.actions?.again) { this.act('again'); return; }
    if (this.exp.fresh) this.setup.seed++;
    this.reset();
  }

  record() { this.now = this.exp.measure(this.state); this.trace.push(this.state.t, this.now); }

  /** Changes parameters. Returns {restarted, notes}. */
  set(patch) {
    const p = { ...this.setup.params, ...patch }, notes = this.exp.fix?.(p) ?? [];
    const changed = this.exp.params.filter((d) => p[d.id] !== this.setup.params[d.id]);
    this.setup.params = p;
    if (changed.some((d) => d.forgets)) this.setup.extra = null;
    const restarted = changed.some((d) => d.restart);
    if (restarted) this.reset(); else if (changed.length) this.after(() => this.exp.tune?.(this.state, p));
    return { restarted, notes };
  }

  act(name, payload) {
    const r = this.after(() => this.exp.actions[name](this.state, payload));
    if (this.exp.keep) this.setup.extra = this.exp.keep(this.state);
    return r;
  }

  /** Does something to the state and measures again. When that turned the clock back, the charts start over too. */
  after(change) {
    const t = this.state.t, r = change();
    if (this.state.t < t) { this.trace.clear(); this.owed = 0; this.record(); } else this.now = this.exp.measure(this.state);
    return r;
  }

  /** Moves on by `real` seconds of real time. See advance. */
  frame(real, speed = 1, budget = 10, clock = () => performance.now()) { return advance([this], real, speed, budget, clock); }

  /** Seconds of a run at speed 1 that one step covers. */
  get stride() { const p = this.setup.params; return this.exp.dt(p) / this.exp.rate(p); }
}

/**
 * Moves runs on together by `real` seconds of real time. They share one clock: the one furthest behind always steps next, so they are never more than
 * one step apart. Stops early after `budget` ms of work, and then the time that was not reached is dropped for all of them alike.
 * Returns {steps, late}: late is true when it could not keep up, and then simulated time runs slower instead of the step growing.
 */
export function advance(runs, real, speed = 1, budget = 10, clock = () => performance.now()) {
  const add = Math.min(real, LONGEST_FRAME) * speed, going = runs.filter((r) => !r.state.done), moved = new Set(), from = clock(); let late = real > LONGEST_FRAME && going.length > 0, steps = 0;
  for (const r of going) r.owed += add;
  for (;;) {
    let next = null; for (const r of going) if (!r.state.done && r.owed >= r.stride && (!next || r.owed > next.owed)) next = r;
    if (!next) break;
    next.exp.step(next.state, next.exp.dt(next.setup.params)); next.owed -= next.stride; moved.add(next); steps++;
    if ((steps & 3) === 0 && clock() - from > budget) { const left = going.filter((r) => !r.state.done), drop = Math.min(...left.map((r) => r.owed)); if (left.some((r) => r.owed >= r.stride)) { late = true; for (const r of left) r.owed -= Math.max(0, drop); } break; }
  }
  for (const r of moved) r.record();
  return { steps, late };
}
/** What one frame at normal speed would do, or one step where a step is longer: the Step button. */
export const nudge = (runs) => advance(runs, Math.max(1 / 60, ...runs.map((r) => r.stride)) * (1 + 1e-9), 1, Infinity, () => 0);

/**
 * What a "Try This" button does. It always starts from the usual settings, so its text is true whatever was pressed before.
 * With keep, the run goes on and only its settings change, so that earlier throws stay to compare with.
 */
export function takeTry(run, { params, keep }) {
  const { setup } = parseSetup(run.exp, { params }); if (!keep) return new Run(run.exp, setup);
  const same = run.exp.params.every((d) => run.setup.params[d.id] === setup.params[d.id]); if (same) run.again(); else run.set(setup.params); return run;
}
