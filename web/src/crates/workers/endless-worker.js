// Web worker: generates one endless-mode level without blocking the page.
// In:  { params: { size, difficulty, feats, allow?, pick? }, target, budgetMs }    Out: { type: 'progress', tries } ... { type: 'done', level | null }
import { generateLevel } from '../core/endless-gen.js';

onmessage = (e) => {
  const { params, target, budgetMs } = e.data;
  const level = generateLevel(params, { target, budgetMs, onProgress: (tries) => postMessage({ type: 'progress', tries }) });
  postMessage({ type: 'done', level });
};
