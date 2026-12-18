// Web worker: generates one Bubbles Endless level without blocking the page.
// In: { target, budgetMs?, seed0 }   Out: { type: 'progress', tries } ... { type: 'done', level | null }
import { generateLevel } from '../core/endless-gen.js';

onmessage = (e) => {
  const { target, budgetMs, seed0 } = e.data;
  const level = generateLevel({ target, budgetMs, seed0, onProgress: (tries) => postMessage({ type: 'progress', tries }) });
  postMessage({ type: 'done', level });
};
