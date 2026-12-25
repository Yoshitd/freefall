// How each experiment is drawn and touched. draw(g, W, H, state, {pal, small, aim, scale}); at() turns a place on the canvas into one in the experiment.
import orbits from './orbits.js'; import pendulum from './pendulum.js'; import thrown from './throw.js'; import waves from './waves.js';
import gas from './gas.js'; import net from './net.js'; import descent from './descent.js'; import diffusion from './diffusion.js';
export const VIEWS = { orbits, pendulum, throw: thrown, waves, gas, net, descent, diffusion };
