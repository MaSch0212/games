// Web worker: a level made on the board drawn in the editor (core/check.js fillBoard).
// In: fillBoard's options   Out: { type: 'done', level | null }
import { fillBoard } from '../core/check.js';

onmessage = (e) => postMessage({ type: 'done', level: fillBoard(e.data) });
