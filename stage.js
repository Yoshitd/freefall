// The canvas an experiment is drawn on: size, fingers, mouse and keyboard.
import { el } from './kit.js';
import { line } from './views/pen.js';

const FAR = 8;   // pixels before a tap becomes a pull

/** lab: {run, set(patch), act(name, payload)}; ask() gives {pal, tool}. */
export function makeStage(view, lab, ask, label) {
  const canvas = el('canvas.stage-canvas', { tabIndex: 0, role: 'img' }), g = canvas.getContext('2d'); let W = 0, H = 0, scale = 1, aim = null, down = null, cross = null, last = null, dirty = true;
  if (view.pull || view.brush) canvas.classList.add('grabs');
  if (view.tap || view.pull) canvas.classList.add('live');
  const spot = (x, y) => view.at?.(W, H, lab.run.state, x, y) ?? null;
  const tap = (p) => { if (!p) return; const full = view.full?.(lab.run); if (full) { lab.say(full); return; } view.tap(lab, p, ask().tool); };
  canvas.onpointerdown = (e) => {
    if (e.button || !(view.tap || view.pull)) return; const p = spot(e.offsetX, e.offsetY); down = { x: e.offsetX, y: e.offsetY, p, moved: false }; cross = null;
    if (view.brush && p) { tap(p); last = p; } if (view.pull || view.brush) try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } dirty = true;
  };
  canvas.onpointermove = (e) => {
    if (!down) return; if (!down.moved && Math.hypot(e.offsetX - down.x, e.offsetY - down.y) < FAR) return; down.moved = true; const p = spot(e.offsetX, e.offsetY); if (!p) return;
    if (view.brush) { if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= view.brush) { tap(p); last = p; } } else if (view.pull && down.p) aim = view.pull(lab, down.p, p, false); dirty = true;
  };
  canvas.onpointerup = (e) => {
    const was = down, p = spot(e.offsetX, e.offsetY); down = last = null; aim = null; dirty = true; if (!was) return;
    if (was.moved) { if (view.pull && was.p && p) { const full = view.full?.(lab.run); if (full) lab.say(full); else view.pull(lab, was.p, p, true); } } else if (view.tap && !view.brush) tap(was.p);
  };
  canvas.onpointercancel = () => { down = last = aim = null; dirty = true; };
  canvas.onkeydown = (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!view.tap) return;
    if (by) { e.preventDefault(); const s = e.shiftKey ? 48 : 12; cross ??= { x: W / 2, y: H / 2 }; cross = { x: Math.min(W, Math.max(0, cross.x + by[0] * s)), y: Math.min(H, Math.max(0, cross.y + by[1] * s)) }; dirty = true; }
    if (e.key === 'Enter' && cross) { e.preventDefault(); tap(spot(cross.x, cross.y)); dirty = true; }
  };
  canvas.onblur = () => { cross = null; dirty = true; };
  function fit() { W = canvas.clientWidth; H = canvas.clientHeight; scale = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); dirty = true; }
  const seen = new ResizeObserver(fit); seen.observe(canvas);
  return {
    canvas, touch() { dirty = true; },
    draw(moved) {
      if (!W || !H || !(moved || dirty)) return false; dirty = false; const { pal } = ask();
      g.setTransform(scale, 0, 0, scale, 0, 0); g.fillStyle = pal.bg; g.fillRect(0, 0, W, H); view.draw(g, W, H, lab.run.state, { pal, small: false, aim, scale });
      if (cross) { line(g, [[cross.x - 14, cross.y], [cross.x + 14, cross.y]], pal.ink, 2); line(g, [[cross.x, cross.y - 14], [cross.x, cross.y + 14]], pal.ink, 2); }
      canvas.setAttribute('aria-label', label()); return true;
    },
    end() { seen.disconnect(); },
  };
}
