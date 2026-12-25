// Small page pieces: icons, buttons, dialogs.
import { el } from './kit.js';
const SVG = 'http://www.w3.org/2000/svg';
export const svg = (tag, props, ...kids) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(props)) if (v !== null && v !== undefined) n.setAttribute(k, v); n.append(...kids); return n; };
const ICONS = {
  home: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9', play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 6v12M15.5 6v12', step: 'M7 5.5v13l8-6.5zM18 6v12', reset: 'M5 5v5h5M5.5 10a7 7 0 1 1-.5 4', two: 'M4 5h7v14H4zM13 5h7v14h-7z', settings: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3M15 5v4M9 10v4M15 15v4',
  save: 'M7 4h10v16l-5-4-5 4z', copy: 'M9 9h10v11H9zM15 9V4H5v11h4', paste: 'M8 5H5v15h14V5h-3M9 3.5h6v4H9zM9 12h6M9 15.5h4', ask: 'M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.8 2.8M14.7 14.7l2.8 2.8M17.5 6.5l-2.8 2.8M9.3 14.7l-2.8 2.8', trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v6M13.5 10.5v6', close: 'M6 6l12 12M18 6 6 18',
};
export const icon = (name) => svg('svg', { viewBox: '0 0 24 24', class: 'k-svg', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));
export const btn = (label, onclick, { kind = 'outline', ic, ...props } = {}) => el(`button.ct-btn.k-sm${kind ? `.ct-btn--${kind}` : ''}`, { type: 'button', onclick, ...props }, ic && icon(ic), el('span', {}, label));
export const iconBtn = (name, label, onclick, props = {}) => el('button.k-icon', { type: 'button', 'aria-label': label, title: label, onclick, ...props }, icon(name));
export const langOf = (s) => (/[а-яА-Я]/.test(s || '') ? 'bg' : undefined);

let count = 0;
/** A modal. Escape, the cross and a click outside close it. Returns {d, close, open()}. */
export function dialog(title, ...kids) {
  const id = `title-${++count}`, d = el('dialog.ct.box', { 'aria-labelledby': id }, el('div.box-top', {}, el('h2.ct-subheading', { id }, title), iconBtn('close', 'Close', () => d.close())), ...kids);
  d.addEventListener('close', () => d.remove()); d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('pointerdown', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); });
  document.body.append(d); d.showModal(); return { d, close: () => d.close(), get open() { return d.open; } };
}
