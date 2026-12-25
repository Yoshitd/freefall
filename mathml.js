// A small part of TeX to MathML, for the equations written in words.js. No DOM: returns markup made only from that file's own text.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const NAMES = { nabla: '∇', partial: '∂', sum: '∑', cdot: '·', times: '×', approx: '≈', le: '≤', ge: '≥', leftarrow: '←', pm: '±', sim: '∼', infty: '∞', in: '∈', odot: '⊙', to: '→', hbar: 'ħ' };
const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', omega: 'ω', Delta: 'Δ', phi: 'φ', tau: 'τ' };
const WORDS = ['sin', 'cos', 'tan', 'log', 'ln', 'exp', 'max', 'min'];
const ACCENT = { bar: '¯', hat: '^', dot: '˙', ddot: '¨' };

function tokens(src) { return src.match(/\\[a-zA-Z]+|\\,|\d+(?:\.\d+)?|[a-zA-Zα-ωΑ-Ω]|[^\s]/g) ?? []; }

/** mathml('v^2 = \\frac{G M}{r}') -> '<math ...>...</math>' */
export function mathml(src, block = true) {
  const t = tokens(src); let i = 0;
  const row = (end) => { let out = ''; while (i < t.length && t[i] !== end) out += scripted(); if (end) { if (t[i] !== end) throw new Error(`${end} is missing in ${src}`); i++; } return `<mrow>${out}</mrow>`; };
  const group = () => { if (t[i] === '{') { i++; return row('}'); } return atom(); };
  function scripted() {
    const base = atom(), big = base.includes('∑'); let sub, sup;
    while (t[i] === '_' || t[i] === '^') { const up = t[i++] === '^'; if (up) sup = group(); else sub = group(); }
    if (sub && sup) return big ? `<munderover>${base}${sub}${sup}</munderover>` : `<msubsup>${base}${sub}${sup}</msubsup>`;
    if (sub) return big ? `<munder>${base}${sub}</munder>` : `<msub>${base}${sub}</msub>`;
    return sup ? `<msup>${base}${sup}</msup>` : base;
  }
  function atom() {
    const k = t[i++]; if (k === undefined) throw new Error(`something is missing in ${src}`);
    if (k === '{') return row('}');
    if (k === '}') throw new Error(`one } too many in ${src}`);
    if (/^\d/.test(k)) return `<mn>${k}</mn>`;
    if (k === '\\,') return '<mspace width="0.25em"/>';
    if (k[0] === '\\') {
      const w = k.slice(1);
      if (w === 'frac') { const a = group(); return `<mfrac>${a}${group()}</mfrac>`; }
      if (w === 'sqrt') return `<msqrt>${group()}</msqrt>`;
      if (w === 'text') { if (t[i++] !== '{') throw new Error(`text needs { in ${src}`); let s = ''; while (t[i] !== '}') s += t[i++]; i++; return `<mi mathvariant="normal">${esc(s)}</mi>`; }
      if (w in ACCENT) return `<mover accent="true">${group()}<mo>${ACCENT[w]}</mo></mover>`;
      if (w in GREEK) return `<mi>${GREEK[w]}</mi>`;
      if (WORDS.includes(w)) return `<mi mathvariant="normal">${w}</mi><mo>&#8289;</mo><mspace width="0.17em"/>`;
      if (w in NAMES) return `<mo>${NAMES[w]}</mo>`;
      throw new Error(`unknown ${k} in ${src}`);
    }
    return /[a-zA-Zα-ωΑ-Ω]/.test(k) ? `<mi>${k}</mi>` : `<mo${'()[]|'.includes(k) ? ' stretchy="false"' : ''}>${esc(k === '-' ? '−' : k)}</mo>`;
  }
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${block ? 'block' : 'inline'}">${row()}</math>`;
}
