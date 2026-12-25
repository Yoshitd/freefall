// Every experiment, in the order they are listed.
import orbits from './orbits.js'; import pendulum from './pendulum.js'; import thrown from './throw.js'; import waves from './waves.js';
import gas from './gas.js'; import net from './net.js'; import descent from './descent.js'; import diffusion from './diffusion.js';
/** @type {import('./schema.js').Experiment[]} */
export const EXPERIMENTS = [orbits, pendulum, thrown, waves, gas, net, descent, diffusion];
export const byId = (id) => EXPERIMENTS.find((e) => e.id === id);
