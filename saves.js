// Setups a person kept, by name. Each is stored as the same short text that can be copied, and read by the same parser.
import { EXPERIMENTS } from './engine/index.js';
import { fromText, toText } from './engine/schema.js';

const KEY = 'freefall.saves', MOST = 100;
let memory = [];   // used when the browser refuses storage
export let lasting = true;

export function readSaves(raw) {
  let list; try { list = JSON.parse(raw ?? '[]'); } catch { return []; }
  return (Array.isArray(list) ? list : []).filter((s) => s && typeof s.name === 'string' && typeof s.text === 'string' && !fromText(EXPERIMENTS, s.text).error).map((s) => ({ name: s.name.slice(0, 60), text: s.text })).slice(0, MOST);
}
export function allSaves() { if (!lasting) return memory; try { memory = readSaves(localStorage.getItem(KEY)); } catch { lasting = false; } return memory; }
function put(list) { memory = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { lasting = false; } }
/** A name used before is replaced. */
export function addSave(name, exp, setup) { const s = { name: name.trim().slice(0, 60) || exp.name, text: toText(exp, setup) }; put([s, ...allSaves().filter((x) => x.name !== s.name)].slice(0, MOST)); return s; }
/** Takes one out and returns a function that puts it back where it was. */
export function dropSave(name) { const list = allSaves(), at = list.findIndex((s) => s.name === name), gone = list[at]; put(list.filter((s) => s.name !== name)); return () => { const now = [...allSaves()]; now.splice(at, 0, gone); put(now); }; }
