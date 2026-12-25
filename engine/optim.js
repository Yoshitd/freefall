// The four optimisers, used by Descent and by Neural Net. Each changes w in place. hold is a momentum factor, 0.9 unless set.
const EPS = 1e-8, RHO = 0.9, B2 = 0.999;
export const OPTIMISERS = {
  sgd: { name: 'SGD', step(w, g, s, lr) { for (let i = 0; i < w.length; i++) w[i] -= lr * g[i]; } },
  momentum: { name: 'Momentum', step(w, g, { a }, lr, hold) { for (let i = 0; i < w.length; i++) { a[i] = hold * a[i] + g[i]; w[i] -= lr * a[i]; } } },
  rmsprop: { name: 'RMSProp', step(w, g, { b }, lr) { for (let i = 0; i < w.length; i++) { b[i] = RHO * b[i] + (1 - RHO) * g[i] * g[i]; w[i] -= (lr * g[i]) / (Math.sqrt(b[i]) + EPS); } } },
  adam: {
    name: 'Adam',
    step(w, g, { a, b, t }, lr, hold) {
      const ca = 1 - hold ** t, cb = 1 - B2 ** t;
      for (let i = 0; i < w.length; i++) { a[i] = hold * a[i] + (1 - hold) * g[i]; b[i] = B2 * b[i] + (1 - B2) * g[i] * g[i]; w[i] -= (lr * (a[i] / ca)) / (Math.sqrt(b[i] / cb) + EPS); }
    },
  },
};
export const memory = (n) => ({ t: 0, a: new Float64Array(n), b: new Float64Array(n) });
export function optimise(id, w, g, mem, lr, hold = 0.9) { mem.t++; OPTIMISERS[id].step(w, g, mem, lr, hold); }
