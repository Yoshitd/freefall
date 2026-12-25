// One experiment's page: stage, run controls, numbers, charts, settings, words. Written once for all of them.
import { el } from './kit.js';
import { Run, advance, nudge as stepOn, takeTry } from './engine/run.js';
import { parseSetup, toText, kindOf, shows } from './engine/schema.js';
import { VIEWS } from './views/index.js';
import { WORDS } from './words.js';
import { mathml } from './mathml.js';
import { withUnit } from './fmt.js';
import { valueText } from './ask.js';
import { icon, btn, iconBtn } from './ui.js';
import { makeStage } from './stage.js';
import { makeChart, dataOf } from './chart.js';
import { rangeOf } from './axes.js';
import { makeControls } from './controls.js';
import { askWhy, saveSetup, copySetup } from './dialogs.js';

const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 4, 8];
const math = (src, block) => document.importNode(new DOMParser().parseFromString(mathml(src, block), 'application/xml').documentElement, true);   // our own markup from words.js
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function openLab(app, exp, setup, notes = []) {
  const view = VIEWS[exp.id], words = WORDS[exp.id];
  let runs = [new Run(exp, setup)], two = null, playing = !still.matches, speed = 3, tool = view.tools?.[0].id, stages = [], charts = [], frame = 0, last = 0, tick = 0, slow = 0, stale = false, dead = false;

  // ---- one place through which everything a person does reaches the runs
  const others = (patch) => { if (!two) return patch; const { [two.id]: gone, ...rest } = patch; void gone; return rest; };
  const lab = {
    get run() { return runs[0]; },
    set(patch, loud) {
      const was = runs.map((r) => r.state.t), all = runs.map((r, i) => r.set(i ? others(patch) : patch)); together(was); const name = exp.params.find((d) => d.id in patch)?.name;
      say(all[0].notes[0] ?? (all[0].restarted && !loud ? `Started again, because “${name}” can only change at the start.` : '')); refresh(); return all[0];
    },
    act(name, payload) { const r = runs.map((q) => q.act(name, payload)); refresh(); return r[0]; },
    say: (t) => say(t),
  };

  // ---- pieces
  const status = el('span.chip'), line = el('p.say', { role: 'status' }), note = el('p.note'), runBtn = el('button.ct-btn.k-sm.run', { type: 'button', onclick: () => toggle() }), speedText = el('span.speed-text', { 'aria-live': 'polite' });
  const say = (t) => { line.textContent = t; };
  const numbers = el('dl.numbers'), stagesBox = el('div.stages'), chartsBox = el('div.charts'), presetsBox = el('div.presets'), twoBox = el('div.two', { hidden: true }), clear = view.clear && btn(view.clear.name, () => lab.act(view.clear.act), { ic: 'trash' });
  const sets = makeControls(exp, (patch) => lab.set(patch));
  const twoBtn = btn('Two Runs', () => (two ? endTwo() : startTwo()), { ic: 'two', 'aria-pressed': 'false' }), whyBtn = btn('Why Did That Happen?', () => why(), { ic: 'ask', hidden: !app.sample });
  const tools = view.tools && el('div.tools', { role: 'radiogroup', 'aria-label': 'What a tap does' }, view.tools.map((t) => el('label.tool', {}, el('input', { type: 'radio', name: 'tool', value: t.id, checked: t.id === tool, onchange: () => { tool = t.id; } }), el('span', {}, t.name))));
  const extra = view.extra && el('div.extra', {}, btn(view.extra.name, () => { lab.act(view.extra.act); }, {}), el('p.help', {}, view.extra.help));

  const transport = el('div.transport', {}, runBtn, btn('Step', () => nudge(), { ic: 'step', 'aria-label': 'Step', title: 'Move one sixtieth of a second on (.)' }), btn('Reset', () => reset(), { ic: 'reset', 'aria-label': 'Reset', title: 'Start this setup again (R)' }),
    el('div.speed', { role: 'group', 'aria-label': 'Speed' }, el('button.k-icon', { type: 'button', 'aria-label': 'Slower', title: 'Slower ([)', onclick: () => pace(-1) }, '−'), speedText, el('button.k-icon', { type: 'button', 'aria-label': 'Faster', title: 'Faster (])', onclick: () => pace(1) }, '+')), status, tools, clear);
  const main = el('div.lab-main', {}, el('div.lab-sticky', {}, twoBox, stagesBox, transport), el('div.lab-says', {}, line, note, el('p.hint', {}, view.hint, view.key && el('span.hint-key', {}, ` ${view.key}`))),
    el('section.block', { 'aria-label': 'Numbers' }, el('div.block-top', {}, el('h2', {}, 'Measured'), whyBtn), numbers), chartsBox, wordsNode());
  const side = el('aside.lab-side', { 'aria-label': 'Settings' }, el('section', {}, el('h2', {}, 'Start From'), presetsBox), el('section', {}, el('h2', {}, 'Settings'), sets.node, extra),
    el('section', {}, el('h2', {}, 'This Setup'), el('div.row', {}, btn('Save', () => saveSetup(app, exp, current()), { ic: 'save' }), btn('Copy As Text', () => copySetup(toText(exp, current())), { ic: 'copy' }), twoBtn)));
  const node = el('div.lab', {}, main, side);
  presetsBox.replaceChildren(...exp.presets.map((p) => el('button.preset', { type: 'button', 'data-id': p.id, onclick: () => load({ params: p.params }) }, p.name)));

  function wordsNode() {
    const eq = ([src, names]) => el('div.eq', {}, el('div.eq-math', { tabIndex: 0, role: 'group', 'aria-label': 'Equation' }, math(src)), el('dl', {}, names.map(([sym, what]) => el('div', {}, el('dt', {}, math(sym, false)), el('dd', {}, what)))));
    return el('div.words', {}, el('section.block', {}, el('h2', {}, 'Watch For'), el('p', {}, words.watch)),
      el('section.block', {}, el('h2', {}, 'Try This'), el('ul.tries', {}, words.tries.map((t) => el('li', {}, btn(t.name, () => tryIt(t)), el('p', {}, t.say))))),
      el('section.block', {}, el('h2', {}, 'Equations'), words.math.map(eq)), el('section.block', {}, el('h2', {}, 'What Is Simplified'), el('ul.plain', {}, words.simple.map((s) => el('li', {}, s)))));
  }

  /** Two runs are compared from the same start: when a change sends one back to its beginning, the other goes back too. */
  function together(was) { const back = runs.map((r, i) => r.state.t < was[i]); if (back.includes(true) && back.includes(false)) runs.forEach((r, i) => { if (!back[i]) (exp.actions?.again ? r.again() : r.reset()); }); }

  // ---- what the buttons do
  const current = () => runs[0].setup;
  function load(raw, how = []) {
    const { setup: s, notes: n } = parseSetup(exp, raw); if (two) endTwo(); runs = [new Run(exp, s)]; build(); say([...how, ...n].join(' ')); if (!still.matches) playing = true; refresh();
  }
  function tryIt(t) { if (two) endTwo(); const r = takeTry(runs[0], t); if (r !== runs[0]) { runs = [r]; build(); } if (!still.matches) playing = true; say(t.say); refresh(); node.scrollTo?.({ top: 0 }); main.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); if (innerWidth < 900) app.scroller.scrollTo({ top: 0 }); }
  function toggle() { if (runs.every((r) => r.state.done)) { runs.forEach((r) => r.again()); playing = true; } else playing = !playing; refresh(); }
  function nudge() { playing = false; if (runs.every((r) => r.state.done)) runs.forEach((r) => r.again()); else stepOn(runs); refresh(); }
  function reset() { runs.forEach((r) => r.reset()); say(runs[0].setup.extra && exp.id === 'orbits' ? 'Back to the moment of your last throw. Choose a start above to clear what you added.' : ''); refresh(); }
  function pace(by) { speed = Math.min(SPEEDS.length - 1, Math.max(0, speed + by)); refresh(); }
  function why() { const was = playing; playing = false; refresh(); askWhy(app, runs[0], () => { playing = was; refresh(); }); }

  // ---- two runs that differ in one setting
  function startTwo(id) {
    const p = current().params, can = exp.params.filter((d) => shows(d, p) && d.id !== 'view' && d.id !== 'arrows'), d = can.find((x) => x.id === id) ?? can.find((x) => x.id === { orbits: 'gravity', pendulum: 'g', throw: 'angle', waves: 'apart', gas: 'width', net: 'act', descent: 'noise', diffusion: 'sampler' }[exp.id]) ?? can[0];
    const value = kindOf(d) === 'choice' ? d.options.find((o) => o.id !== p[d.id]).id : kindOf(d) === 'flag' ? !p[d.id] : p[d.id] * 1.25 <= d.max && p[d.id] ? +(p[d.id] * 1.25).toPrecision(3) : p[d.id] ? +(p[d.id] * 0.8).toPrecision(3) : +(d.max / 5).toPrecision(2);
    two = { id: d.id }; const b = parseSetup(exp, { ...current(), params: { ...p, ...d.options?.find((o) => o.id === value)?.sets, [d.id]: value } }).setup; b.extra = d.forgets ? null : current().extra;
    const a = new Run(exp, structuredClone(current())); runs = [a, new Run(exp, b)];   // both from the start, so that they can be compared
    const pick = el('select.ct-input.k-input', { 'aria-label': 'Setting that differs', onchange: () => startTwo(pick.value) }, can.map((x) => el('option', { value: x.id, selected: x.id === d.id }, x.name)));
    const own = makeControls(exp, (patch) => { const was = runs.map((r) => r.state.t), q = runs[1].set(patch); together(was); say(q.notes[0] ?? ''); refresh(); }, [d.id], 'second'); two.show = own.show;
    twoBox.replaceChildren(el('div.two-pick', {}, el('span', {}, 'Two runs that differ in'), pick, btn('End', () => endTwo(), { ic: 'close' })), el('div.two-set', {}, el('strong', {}, 'Second run'), own.node)); twoBox.hidden = false; build(); refresh();
  }
  function endTwo() { two = null; runs = [runs[0]]; twoBox.hidden = true; twoBox.replaceChildren(); build(); refresh(); }

  // ---- drawing
  function build() {
    stages.forEach((s) => s.end());
    stages = runs.map((r, i) => makeStage(view, i ? { ...lab, run: r, set: lab.set, act: lab.act, say } : lab, () => ({ pal: app.pal, tool }), () => `${exp.name}${two ? `, ${i ? 'second' : 'first'} run` : ''}. ${playing ? 'Running' : 'Paused'}. ${view.hint}`));
    stagesBox.replaceChildren(...stages.map((s, i) => el('div.stage', { style: view.ratio && !two ? `--ratio:${view.ratio}` : null }, two && el('p.stage-name', {}, el('b', {}, i ? 'Second' : 'First'), el('span')), s.canvas)));
    stagesBox.classList.toggle('pair', !!two); node.classList.toggle('with-two', !!two);
    charts = exp.charts.map((def) => { const each = runs.map((_, i) => makeChart(def, { who: two ? (i ? 'second run' : 'first run') : '' })); return { def, each }; });
    chartsBox.classList.toggle('pair', !!two); chartsBox.replaceChildren(...charts.flatMap((c) => c.each.map((x) => x.node)));
    numbers.replaceChildren(...exp.measures.map((m) => el('div', { 'data-id': m.id }, el('dt', {}, m.name), runs.map(() => el('dd')))));
    numbers.classList.toggle('pair', !!two);
  }
  function figures() {
    for (const row of numbers.children) { const m = exp.measures.find((x) => x.id === row.dataset.id), all = runs.map((r) => r.now[m.id]); row.hidden = all.every((v) => v === null || v === undefined); [...row.querySelectorAll('dd')].forEach((dd, i) => { const t = withUnit(all[i], m.digits ?? null, m.unit); if (dd.textContent !== t) dd.textContent = t; }); }
    const t = exp.note?.(runs[0].state) ?? ''; if (note.textContent !== t) note.textContent = t;
    if (two) { const d = exp.params.find((x) => x.id === two.id); stagesBox.querySelectorAll('.stage-name span').forEach((s, i) => { s.textContent = `${d.name}: ${valueText(d, runs[i].setup.params[d.id])}`; }); }
    if (clear) clear.hidden = !view.clear.when(runs[0].state);
  }
  function plots() { for (const { def, each } of charts) { const all = runs.map((r) => dataOf(r, def)), range = rangeOf(all); each.forEach((c, i) => c.draw(all[i], app.pal, range)); } }
  function buttons() {
    const done = runs.every((r) => r.state.done), on = playing && !done;
    runBtn.replaceChildren(icon(on ? 'pause' : 'play'), el('span', {}, on ? 'Pause' : done ? 'Run Again' : 'Run')); runBtn.title = 'Space';
    status.textContent = done ? 'Finished' : !on ? 'Paused' : slow > 20 ? 'Running, slower than asked: this device cannot keep up' : 'Running'; status.dataset.on = String(on);
    speedText.textContent = `${SPEEDS[speed]}×`;
  }
  /** After any change by hand: everything on the page agrees again at once. */
  function refresh() {
    const p = current().params; sets.show(p); two?.show(runs[1].setup.params); twoBtn.setAttribute('aria-pressed', String(!!two)); twoBtn.lastChild.textContent = two ? 'Back To One Run' : 'Two Runs';
    const same = exp.presets.find((q) => { const s = parseSetup(exp, { params: q.params }).setup.params; return exp.params.every((d) => s[d.id] === p[d.id]) && !current().extra; }); for (const b of presetsBox.children) b.setAttribute('aria-pressed', String(b.dataset.id === same?.id));
    stages.forEach((s) => s.touch()); buttons(); figures(); plots();
  }
  function loop(now) {
    if (dead) return; frame = requestAnimationFrame(loop);
    const real = last ? (now - last) / 1000 : 0; last = now; let moved = false, late = false;
    if (playing && real > 0) { const f = advance(runs, real, SPEEDS[speed], 9); moved = f.steps > 0; late = f.late && real < 0.09; }
    const was = slow > 20; slow = late ? Math.min(40, slow + 1) : Math.max(0, slow - 1); if (was !== slow > 20) buttons();
    stages.forEach((s) => s.draw(moved));
    tick++; stale ||= moved; if (stale && tick % 6 === 0) figures(); if (stale && tick % 6 === 3) { plots(); stale = false; } if (tick % 60 === 0) charts.forEach((c) => c.each.forEach((x) => x.fill()));
    if (moved && runs.every((r) => r.state.done)) { buttons(); figures(); plots(); }
  }
  const hidden = () => { last = 0; if (document.hidden) cancelAnimationFrame(frame); else if (!dead) { cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', hidden);

  build(); say(notes.join(' ')); refresh(); frame = requestAnimationFrame(loop);
  return {
    node, title: exp.name, lab, load, current,
    get runs() { return runs; }, get playing() { return playing; },
    theme() { refresh(); }, sample() { whyBtn.hidden = !app.sample; },
    /** true when the key did something. */
    key(e) { const f = { ' ': toggle, '.': nudge, r: reset, '[': () => pace(-1), ']': () => pace(1), t: () => (two ? endTwo() : startTwo()) }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; f?.(); return !!f; },
    end() { dead = true; cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hidden); stages.forEach((s) => s.end()); },
  };
}
