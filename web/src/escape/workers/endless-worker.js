// Web worker: one Endless level (core/endless.js makeEndless) without blocking the page.
// In: makeEndless' options   Out: { type: 'done', level | null }
import { makeEndless } from '../core/endless.js';

onmessage = (e) => postMessage({ type: 'done', level: makeEndless(e.data) });
