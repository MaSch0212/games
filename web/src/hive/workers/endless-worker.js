// Web worker: makes one Hive Endless level without blocking the page.
// In: { tier, features?, allow?, pick?, seed, timeMs?, tilings?, size? }   Out: { type: 'done', level | null }
import { makeEndless } from '../core/endless.js';

onmessage = (e) => {
  const { tier, features, allow, pick, seed, timeMs, tilings, size } = e.data;
  let level = null;
  try { level = makeEndless({ tier, features, allow, pick, seed, timeMs, tilings, size }); } catch { /* none */ }
  postMessage({ type: 'done', level });
};
