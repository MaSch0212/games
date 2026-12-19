// Web worker: the editor's Generate, a level made into the comb the player drew (core/check.js fillShape).
// In: { level, tier, feats, seed, timeMs? }   Out: { type: 'done', level | null }
import { fillShape } from '../core/check.js';

onmessage = (e) => {
  let level = null;
  try { level = fillShape(e.data); } catch { /* none */ }
  postMessage({ type: 'done', level });
};
