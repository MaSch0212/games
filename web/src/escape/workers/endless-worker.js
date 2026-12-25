// Web worker: one Endless level (core/endless.js makeEndless) without blocking the page.
// In: makeEndless' options   Out: { type: 'done', level | null }
import { makeEndless } from '../core/endless.js';

onmessage = async (e) => {
  // (the seeds are for Masters alone)
  const seeds = e.data.tier === 5 ? (await import('../core/seeds.js')).SEEDS : [];
  postMessage({ type: 'done', level: makeEndless({ ...e.data, seeds }) });
};
