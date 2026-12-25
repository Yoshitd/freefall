// Settings of an experiment, built from its schema.
import { el } from './kit.js';
import { kindOf, shows } from './engine/schema.js';

const NOTCHES = 1000;
const toSlider = (d, v) => (d.log ? (NOTCHES * Math.log(v / d.min)) / Math.log(d.max / d.min) : v);
/** Values from a log slider are rounded to two figures, so that they read well. */
const fromSlider = (d, x) => (d.log ? Math.min(d.max, Math.max(d.min, +(d.min * (d.max / d.min) ** (x / NOTCHES)).toPrecision(2))) : +(+x).toPrecision(10));

function control(d, id, change) {
  const help = d.help ? el('p.help', { id: `${id}-help` }, d.help) : null, about = help ? { 'aria-describedby': help.id } : {};
  if (kindOf(d) === 'choice') {
    const s = el('select.ct-input.k-input', { id, ...about, onchange: () => change({ ...d.options.find((o) => o.id === s.value).sets, [d.id]: s.value }) }, d.options.map((o) => el('option', { value: o.id }, o.name)));
    return { node: el('div.set', {}, el('label', { htmlFor: id }, d.name), s, help), show: (v) => { s.value = v; } };
  }
  if (kindOf(d) === 'flag') {
    const i = el('input', { type: 'checkbox', role: 'switch', id, ...about, onchange: () => change({ [d.id]: i.checked }) });
    return { node: el('div.set', {}, el('label.ct-switch', {}, i, d.name), help), show: (v) => { i.checked = v; } };
  }
  const slide = el('input.ct-range', { type: 'range', id, ...about, min: d.log ? 0 : d.min, max: d.log ? NOTCHES : d.max, step: d.log ? 1 : d.step, oninput: () => change({ [d.id]: fromSlider(d, slide.value) }) });
  const box = el('input.ct-input.k-input.num', { type: 'number', min: d.min, max: d.max, step: 'any', 'aria-label': `${d.name}${d.unit ? ` in ${d.unit}` : ''}`, onchange: () => { const v = Number(box.value); if (box.value !== '' && Number.isFinite(v)) change({ [d.id]: Math.min(d.max, Math.max(d.min, v)) }); else show(now); } });
  let now; const show = (v) => { now = v; slide.value = toSlider(d, v); slide.style.setProperty('--v', `${(100 * (slide.value - slide.min)) / (slide.max - slide.min)}%`); slide.setAttribute('aria-valuetext', `${v}${d.unit ? ` ${d.unit}` : ''}`); if (document.activeElement !== box) box.value = +v.toPrecision(6); };
  box.addEventListener('blur', () => show(now)); box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
  return { node: el('div.set', {}, el('div.set-top', {}, el('label', { htmlFor: id }, d.name), el('span.set-num', {}, box, el('span', {}, d.unit ?? ''))), slide, help), show };
}

/** {node, show(params)}. change(patch) is called while a slider moves. only: ids to build, all when absent. */
export function makeControls(exp, change, only, prefix = 'set') {
  const all = exp.params.filter((d) => !only || only.includes(d.id)).map((d) => ({ d, ...control(d, `${prefix}-${d.id}`, change) }));
  return { node: el('div.sets', {}, all.map((c) => c.node)), show(params) { for (const { d, node, show } of all) { node.hidden = !only && !shows(d, params); show(params[d.id]); } } };
}
