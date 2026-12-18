// Web worker: generates one Bubbles Endless level without blocking the page.
// In: { target, budgetMs?, seed0, choice? }   Out: { type: 'progress', tries } ... { type: 'done', level | null }
import { generateLevel } from '../core/endless-gen.js';

onmessage = (e) => {
  const { target, budgetMs, seed0, choice } = e.data;
  const level = generateLevel({ target, budgetMs, seed0, choice, onProgress: (tries) => postMessage({ type: 'progress', tries }) });
  postMessage({ type: 'done', level });
};
