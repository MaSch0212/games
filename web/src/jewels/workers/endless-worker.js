// Web worker: makes one Jewels Endless level without blocking the page.
// In: { target, seed0, budgetMs?, allow?, pick? }   Out: { type: 'done', level | null }
import { generateLevel } from '../core/endless.js';

onmessage = (e) => postMessage({ type: 'done', level: generateLevel(e.data) });
