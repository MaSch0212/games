// Web worker: checks a level from the editor (core/check.js) without freezing the page.
// Message in:  { id, rows }      Message out: { id, result }
import { checkLevel } from '../core/check.js';

onmessage = (e) => {
  const { id, rows } = e.data;
  let result;
  try { result = checkLevel(rows); } catch { result = { status: 'unknown' }; }
  postMessage({ id, result });
};
