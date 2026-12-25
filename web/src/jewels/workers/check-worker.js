// Web worker: checks a level from the editor (core/check.js) without freezing the page.
// Message in:  { id, level: { rows, frost, colors, seed, turn, goals } }      Message out: { id, result }
import { checkLevel } from '../core/check.js';

onmessage = (e) => {
  const { id, level } = e.data;
  let result;
  try { result = checkLevel(level); } catch (err) { console.error('Jewels: the check of a level failed', err, level); result = { status: 'unknown' }; }
  postMessage({ id, result });
};
