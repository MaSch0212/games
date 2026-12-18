// Web worker: whether a Bubbles level can still be won with the shots left (core/stuck.js), off the page's thread.
// In: { id, def, state }   Out: { id, result: 'won' | 'lost' | 'unknown' }
import { loadLevel } from '../core/engine.js';
import { canStillWin } from '../core/stuck.js';

onmessage = (e) => {
  const { id, def, state } = e.data;
  const L = loadLevel(def);
  postMessage({ id, result: canStillWin(L, { ...state, cells: new Uint8Array(state.cells) }, { deadline: Date.now() + 4000 }) });
};
