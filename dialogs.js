// Dialogs: ask Claude, save, copy, paste, settings.
import { el, toast, setTheme, THEMES } from './kit.js';
import { btn, dialog, langOf } from './ui.js';
import { EXPERIMENTS } from './engine/index.js';
import { fromText } from './engine/schema.js';
import { setupPrompt, readSetup, whyPrompt, changes, failText } from './ask.js';
import { addSave, lasting } from './saves.js';

const paragraphs = (text) => text.split(/\n{2,}|\n(?=[-•])/).filter((s) => s.trim()).map((s) => el('p', { lang: langOf(s) }, s.trim()));

/**
 * One question to Claude at a time. ask() cancels the one before it; halt() cancels without a word; the Stop button cancels and says so.
 * work gets {signal, live()}: live is false as soon as its answer is no longer wanted.
 */
function talk(out) {
  let now = null;
  const drop = () => { const old = now; now = null; stop.hidden = true; old?.abort(); return !!old; };
  const stop = btn('Stop', () => { if (drop()) out.replaceChildren(el('p', {}, failText({ code: 'cancelled' }))); }, { hidden: true, className: 'ct-btn k-sm ct-btn--outline stop' });
  return {
    stop, halt: drop,
    async ask(waiting, work) {
      drop(); const me = now = new AbortController(); stop.hidden = false; out.replaceChildren(el('p.ct-note', {}, waiting));
      try { await work({ signal: me.signal, live: () => now === me }); } catch (e) { if (now === me) out.replaceChildren(el('p', {}, failText(e))); } finally { if (now === me) { now = null; stop.hidden = true; } }
    },
  };
}

/** Words to a setup. Nothing changes until he presses the button under what was understood. */
export function setUpWithClaude(app, here) {
  const wish = el('textarea.ct-input.wish', { rows: 3, 'aria-label': 'What do you want to see?', placeholder: 'What if gravity were half and there were three suns?' }), out = el('div.answer', { 'aria-live': 'polite' }), send = el('button.ct-btn.k-sm', { type: 'submit' }, 'Ask Claude'), claude = talk(out);
  const form = el('form', { onsubmit: (e) => { e.preventDefault(); go(); } }, wish, el('div.row.end', {}, claude.stop, send)), box = dialog('Set Up With Claude', el('p', {}, 'Say what you want to see. Your words and the open setup are sent to Claude.'), form, out);
  box.d.addEventListener('close', claude.halt);
  wish.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); } }; wish.focus();
  function go() {
    if (!wish.value.trim()) return; send.className = 'ct-btn k-sm';
    claude.ask('Claude is choosing the settings.', async ({ signal, live }) => {
      const r = readSetup(await app.sample.json(setupPrompt(wish.value, here), { cache: false, signal })); if (!live()) return;
      if (r.error) { out.replaceChildren(el('p', {}, r.error)); return; }
      const list = changes(r.exp, r.setup.params);
      out.replaceChildren(el('div.found', {}, el('h3', {}, r.exp.name), list.length ? el('dl.found-list', {}, list.map(([n, v]) => el('div', {}, el('dt', {}, n), el('dd', {}, v)))) : el('p', {}, 'The usual settings.'), r.why && el('p', { lang: langOf(r.why) }, r.why), r.cannot && el('p', { lang: langOf(r.cannot) }, el('strong', {}, 'Not possible here: '), r.cannot), r.notes.map((n) => el('p.ct-note', {}, n))),
        el('div.row.end', {}, btn('Use This Setup', () => { box.close(); app.open(r.exp, r.setup, r.notes); }, { className: 'ct-btn k-sm use' })));
      send.className = 'ct-btn k-sm ct-btn--outline'; out.querySelector('.use').focus();   // one pink button at a time
    });
  }
}

export function askWhy(app, run, after) {
  const ask = el('input.ct-input.k-input', { 'aria-label': 'Your question', value: 'Why did that happen?' }), out = el('div.answer', { 'aria-live': 'polite' }), send = el('button.ct-btn.k-sm', { type: 'submit' }, 'Ask Claude'), claude = talk(out);
  const box = dialog('Why Did That Happen?', el('p', {}, 'The setup, the measured numbers and the course of the charts are sent to Claude. The run waits meanwhile.'), el('form.line-form', { onsubmit: (e) => { e.preventDefault(); go(); } }, ask, el('div.row', {}, claude.stop, send)), out);
  box.d.addEventListener('close', () => { claude.halt(); after(); }); ask.select();
  function go() {
    claude.ask('Claude is reading the measurements.', async ({ signal, live }) => {
      const r = await app.sample(whyPrompt(run, ask.value), { cache: false, signal, onText: ({ text }) => { if (live()) out.replaceChildren(...paragraphs(text)); } }); if (!live()) return;
      out.replaceChildren(...paragraphs(r.text), r.truncated ? el('p.ct-note', {}, 'The answer was cut short.') : '', el('p.ct-note', {}, 'Written by Claude from the numbers above. It can be wrong; the measurements are not from Claude.'));
    });
  }
}

export function saveSetup(app, exp, setup) {
  const name = el('input.ct-input.k-input', { 'aria-label': 'Name', maxLength: 60, placeholder: exp.name });
  const box = dialog('Save This Setup', el('p', {}, 'It keeps the settings, the seed and what you added by hand. Find it on the first page.'), el('form.line-form', { onsubmit: (e) => { e.preventDefault(); const s = addSave(name.value, exp, setup); box.close(); toast(lasting ? `Saved “${s.name}”.` : `Saved “${s.name}” until you close this page. This browser does not let the page store anything.`); } }, name, el('button.ct-btn.k-sm', { type: 'submit' }, 'Save'))); name.focus();
}

export async function copySetup(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it on the first page to open it again, or send it to a friend.'); } catch {
    const t = el('textarea.ct-input.wish', { rows: 4, readOnly: true, 'aria-label': 'Setup as text' }, text); dialog('Copy This Setup', el('p', {}, 'The clipboard is not open to this page. Select the text and copy it.'), t); t.focus(); t.select();
  }
}

export function pasteSetup(app) {
  const t = el('textarea.ct-input.wish', { rows: 4, 'aria-label': 'Setup as text', placeholder: 'freefall orbits gravity=0.5', spellcheck: false }), out = el('p', { role: 'status' });
  const box = dialog('Paste A Setup', el('form', { onsubmit: (e) => { e.preventDefault(); go(); } }, t, out, el('div.row.end', {}, el('button.ct-btn.k-sm', { type: 'submit' }, 'Open')))); t.focus();
  t.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  function go() { const r = fromText(EXPERIMENTS, t.value); if (r.error) { out.textContent = r.error; return; } box.close(); app.open(r.exp, r.setup, r.notes); }
}

const KEYS = [['Space', 'Run or pause'], ['.', 'One step'], ['R', 'Reset'], ['[ ]', 'Slower, faster'], ['T', 'Two runs'], ['H', 'First page'], ['1 to 8', 'Open an experiment'], ['?', 'This window']];
export function settings(app) {
  const pick = el('div.themes', { role: 'radiogroup', 'aria-label': 'Theme' }, THEMES.map((t) => el('label.theme', { 'data-theme': t }, el('input', { type: 'radio', name: 'theme', checked: document.body.dataset.theme === t, onchange: () => { setTheme(t); app.themed(); } }), el('span', {}, t[0].toUpperCase() + t.slice(1)))));
  dialog('Settings', el('h3', {}, 'Theme'), pick, el('h3', {}, 'Keys'), el('dl.keys', {}, KEYS.map(([k, what]) => el('div', {}, el('dt', {}, el('kbd', {}, k)), el('dd', {}, what)))), el('p.ct-note', {}, 'Everything runs on this device. Only what you ask Claude leaves it.'));
}
