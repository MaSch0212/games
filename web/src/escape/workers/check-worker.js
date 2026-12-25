// Web worker: checks a level from the editor (core/check.js) without freezing the page.
// Message in:  { id, level: { rows, blocks, kinds, exits } }      Message out: { id, result }
import { checkLevel } from '../core/check.js';

onmessage = (e) => {
  const { id, level } = e.data;
  let result;
  try { result = checkLevel(level); } catch { result = { status: 'unknown' }; }
  postMessage({ id, result });
};
