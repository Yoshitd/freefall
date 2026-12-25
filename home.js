// The first page: every experiment running small, and the setups a person kept.
import { el, toast } from './kit.js';
import { EXPERIMENTS } from './engine/index.js';
import { parseSetup, fromText } from './engine/schema.js';
import { Run } from './engine/run.js';
import { VIEWS } from './views/index.js';
import { WORDS } from './words.js';
import { btn, iconBtn, langOf, svg } from './ui.js';
import { appleSvg } from './apple.js';
import { allSaves, dropSave } from './saves.js';
import { setUpWithClaude, pasteSetup } from './dialogs.js';

/** A lively start for each tile, and how far it has run before it is first seen. */
const TILES = {
  orbits: { params: { system: 'suns', suns: 3, planets: 2, view: 8 }, warm: 0.6 }, pendulum: { params: { copies: 24, gap: 0.02 }, warm: 4 }, throw: { params: { drag: true }, warm: 1.1, before: [{ angle: 25 }, { angle: 65, drag: false }] }, waves: { params: {}, warm: 3.4 },
  gas: { params: { n: 200, size: 0.6 }, warm: 40 }, net: { params: { noise: 0.03 }, warm: 500, speed: 0.4 }, descent: { params: {}, warm: 40, speed: 0.6 }, diffusion: { params: { shape: 'smile', points: 700, moves: 80 }, warm: 100 },
};
/** An apple on the path of its fall, a strip of paper. */
const arc = () => { const d = 'M6 226C52 60 96 14 138 14S214 60 236 128'; return svg('svg', { viewBox: '0 0 260 232', class: 'cover-arc' }, svg('path', { d, class: 'under' }), svg('path', { d, class: 'edge' }), svg('path', { d, class: 'top' }), appleSvg('translate(204 84) rotate(17) scale(0.86)')); };
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function openHome(app) {
  const tiles = EXPERIMENTS.map((exp) => {
    const canvas = el('canvas', { 'aria-hidden': 'true' }), node = el('a.tile', { href: `#/${exp.id}`, 'data-id': exp.id }, canvas, el('span.tile-words', {}, el('strong', {}, exp.name), el('span', {}, WORDS[exp.id].tile)));
    return { exp, node, canvas, g: canvas.getContext('2d'), run: null, seen: false, W: 0, H: 0, last: 0, rest: 0 };
  });
  const saves = el('section.saves', { hidden: true }), claude = el('button.ct-btn', { type: 'button', hidden: !app.sample, onclick: () => setUpWithClaude(app, null) }, 'Set Up With Claude');
  const node = el('div.home', {}, el('header.cover', {}, el('div.cover-words', {}, el('h1.ct-title', {}, 'Freefall'), el('p.ct-lead', {}, 'Eight experiments that run as you watch. Change gravity, a wave or a learning rate, and see what follows from it.'), el('div.row', {}, claude, btn('Paste A Setup', () => pasteSetup(app), { ic: 'paste' }))),
    el('div.cover-art', { 'aria-hidden': 'true' }, el('img.cover-sun', { src: 'ds/art/sun-torn.svg', alt: '' }), arc())), saves, el('div.tiles', {}, tiles.map((t) => t.node)));

  function drawSaves() {
    const list = allSaves(); saves.hidden = !list.length;
    saves.replaceChildren(el('h2', {}, 'Your Setups'), el('ul', {}, list.map((s) => { const r = fromText(EXPERIMENTS, s.text); return el('li', {}, el('button.save', { type: 'button', onclick: () => app.open(r.exp, r.setup, r.notes) }, el('strong', { lang: langOf(s.name) }, s.name), el('span', {}, r.exp.name)), iconBtn('trash', `Delete ${s.name}`, () => { const undo = dropSave(s.name); drawSaves(); toast(`Deleted “${s.name}”.`, { label: 'Undo', run: () => { undo(); drawSaves(); } }); })); })));
  }
  /** Built when first seen, one a frame, already some way in so that there is something to look at. */
  function warm(t) {
    const { exp } = t, { params, warm: far, before } = TILES[exp.id]; t.run = new Run(exp, parseSetup(exp, { params: { ...params, ...before?.[0] } }).setup); const finish = () => { while (!t.run.state.done) t.run.exp.step(t.run.state, exp.dt(t.run.setup.params)); };
    if (before) { finish(); for (const p of before.slice(1)) { t.run.set({ ...params, ...p }); finish(); } t.run.set(parseSetup(exp, { params }).setup.params); }
    const dt = exp.dt(t.run.setup.params), stop = performance.now() + 60; while (t.run.state.t < far && !t.run.state.done && performance.now() < stop) exp.step(t.run.state, dt);
  }
  function paint(t) { const scale = Math.min(2, devicePixelRatio || 1); t.g.setTransform(scale, 0, 0, scale, 0, 0); t.g.fillStyle = app.pal.bg; t.g.fillRect(0, 0, t.W, t.H); VIEWS[t.exp.id].draw(t.g, t.W, t.H, t.run.state, { pal: app.pal, small: true, scale }); }
  const size = (t) => { const scale = Math.min(2, devicePixelRatio || 1); t.W = t.canvas.clientWidth; t.H = t.canvas.clientHeight; t.canvas.width = Math.round(t.W * scale); t.canvas.height = Math.round(t.H * scale); if (t.run && t.W) paint(t); };
  const sized = new ResizeObserver((all) => all.forEach((e) => size(tiles.find((t) => t.canvas === e.target)))), looked = new IntersectionObserver((all) => all.forEach((e) => { const t = tiles.find((x) => x.node === e.target); t.seen = e.isIntersecting; t.last = 0; }), { rootMargin: '80px' });
  tiles.forEach((t) => { sized.observe(t.canvas); looked.observe(t.node); });

  // At most this much work a frame, shared in turn, so that a slow phone still scrolls. Each tile then moves by the real time since it was last drawn.
  let frame = 0, turn = 0, dead = false; const SHARE = 7;
  function loop(now) {
    if (dead) return; frame = requestAnimationFrame(loop); const from = performance.now(), seen = tiles.filter((t) => t.seen && t.W);
    const cold = seen.find((t) => !t.run); if (cold) { warm(cold); paint(cold); return; } if (still.matches) return;
    for (let i = 0; i < seen.length && performance.now() - from < SHARE; i++) {
      const t = seen[turn++ % seen.length]; if (now - t.last < 28) continue; const real = t.last ? (now - t.last) / 1000 : 0; t.last = now;
      if (t.run.state.done) { t.rest += real; if (t.rest < 1.6) continue; t.rest = 0; t.run.again(); }
      if (t.run.frame(Math.min(real, 0.1), TILES[t.exp.id].speed ?? 1, 5).steps) paint(t);
    }
  }
  const hidden = () => { cancelAnimationFrame(frame); tiles.forEach((t) => { t.last = 0; }); if (!document.hidden && !dead) frame = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', hidden); drawSaves(); frame = requestAnimationFrame(loop);
  return { node, title: 'Freefall', tiles, theme() { tiles.forEach((t) => t.run && t.W && paint(t)); }, sample() { claude.hidden = !app.sample; }, key: () => false, end() { dead = true; cancelAnimationFrame(frame); sized.disconnect(); looked.disconnect(); document.removeEventListener('visibilitychange', hidden); } };
}
