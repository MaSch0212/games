// Web worker: a level made into the field drawn in the editor (core/check.js fillField).
// In: fillField's options   Out: { type: 'done', level | null }
import { fillField } from '../core/check.js';

onmessage = (e) => postMessage({ type: 'done', level: fillField(e.data) });
