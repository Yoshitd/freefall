import { openDesk, setTheme, savedTheme, setIcon, el } from './kit.js';
import { EXPERIMENTS, byId } from './engine/index.js';
import { parseSetup } from './engine/schema.js';
import { palette } from './views/pen.js';
import { btn, iconBtn } from './ui.js';
import { openHome } from './home.js';
import { openLab } from './lab.js';
import { settings, setUpWithClaude } from './dialogs.js';
import { drawIcon } from './icon.js';

const $ = (id) => document.getElementById(id);
const app = { pal: null, sample: null, page: null, scroller: $('view'), pending: null,
  /** Opens an experiment, with a setup when one is given. */
  open(exp, setup, notes = []) { if (location.hash === `#/${exp.id}` && app.page?.load) { app.page.load(setup, notes); return; } app.pending = { id: exp.id, setup, notes }; go(`#/${exp.id}`); },
  themed() { app.pal = palette(); app.page?.theme(); },
};
function go(hash) { try { location.hash = hash; } catch { /* a frame that forbids it still works through route() */ } if (shown !== hash) route(hash); }

let shown = null;
function route(hash) {
  shown = hash; const exp = byId(hash.replace('#/', '')); app.page?.end();
  const wait = app.pending?.id === exp?.id ? app.pending : null; app.pending = null;
  app.page = exp ? openLab(app, exp, wait?.setup ?? parseSetup(exp, {}).setup, wait?.notes) : openHome(app);
  $('view').replaceChildren(app.page.node); $('view').scrollTop = 0; document.body.dataset.page = exp ? 'lab' : 'home'; bar(exp); rail(exp);
}
function bar(exp) {
  $('bar').replaceChildren(...[exp && iconBtn('home', 'First page (H)', () => go('#/')), exp ? el('h1.bar-title', {}, exp.name) : el('span.bar-title', {}, 'Freefall'),
    exp && el('select.ct-input.k-input.bar-pick', { 'aria-label': 'Experiment', onchange: (e) => go(`#/${e.target.value}`) }, EXPERIMENTS.map((e) => el('option', { value: e.id, selected: e === exp }, e.name))),
    el('span.bar-gap'), exp && app.sample && btn('Set Up With Claude', () => setUpWithClaude(app, app.page.current()), { ic: 'ask', className: 'ct-btn k-sm ct-btn--outline bar-claude' }), app.install && btn('Install', app.install, {}), iconBtn('settings', 'Settings', () => settings(app))].filter(Boolean));
}
function rail(exp) { $('rail').hidden = !exp; if (exp) $('rail').replaceChildren(...EXPERIMENTS.map((e) => el('a', { href: `#/${e.id}`, 'aria-current': e === exp ? 'page' : null }, e.name))); }

addEventListener('hashchange', () => { if (location.hash !== shown) route(location.hash || '#/'); });
// links inside the page are followed here, so that they also work in a frame whose address is not its own
addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#/"]'); if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.getAttribute('href')); } });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  const t = e.target, typing = t.matches?.('input:not([type=range],[type=checkbox],[type=radio]),textarea,select'), presses = t.matches?.('button,a,summary,input');
  if (typing || (presses && (e.key === ' ' || e.key === 'Enter'))) return;
  if (/^[1-8]$/.test(e.key)) go(`#/${EXPERIMENTS[e.key - 1].id}`); else if (e.key === 'h' || e.key === 'H') go('#/'); else if (e.key === '?') settings(app); else if (!app.page?.key(e)) return;
  e.preventDefault();
});

setTheme(savedTheme()); app.pal = palette(); route(location.hash || '#/');
document.fonts?.ready.then(() => app.page?.theme());   // canvas text waits for the fonts
window.freefall = app;

window.claude?.use('sample').then((s) => { if (!s?.json) return; app.sample = s; app.page?.sample(); bar(byId(shown.replace('#/', ''))); }, () => {});
openDesk().then(async (desk) => {
  if (desk.kind === 'app') {
    document.body.classList.toggle('installed', desk.mac); setIcon(desk, drawIcon);
    desk.d.window.setOptions({ ...(desk.mac && { titleBarStyle: 'hiddenInset' }), width: 1180, height: 780, minWidth: 380, minHeight: 480 }).catch(console.warn); return;
  }
  if (await desk.install?.state().catch(() => '') !== 'available') return;
  app.install = async () => { const r = await desk.install.request().catch(() => 'failed'); if (r === 'installed') { app.install = null; bar(byId(shown.replace('#/', ''))); } };
  bar(byId(shown.replace('#/', '')));
}, () => {});
