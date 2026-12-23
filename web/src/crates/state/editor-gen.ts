// The options of the editor's Generate, kept on the device: those of Endless, and a difficulty.
import { createSignal } from 'solid-js';
import type { GenerateOptions } from '../../shared/edit/GenerateDialog';
import { optionsOf, type EndlessOptions } from '../../shared/hub/options';
import { rangeOf } from '../../shared/tier-range';
import { DIFFICULTIES, FEATURES } from '../core/endless-gen.js';

const KEY = 'games.crates.editorGen';
const START: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 2] };

/** What was stored: `{ mode, off, pick, size, range }`, or `{ difficulty, feats }` from before, when a level had just the features that were chosen. */
export function editorGenOf(x: unknown): GenerateOptions {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const tier = DIFFICULTIES.indexOf(o.difficulty as string), feats = Array.isArray(o.feats) && o.feats.length ? { mode: 'pick', pick: o.feats } : {};
  const range = Array.isArray(o.range) ? o.range.map((v) => Number(v) + 1) : tier > 0 ? [tier, tier] : null;
  const [from, to] = rangeOf(range);
  return { ...optionsOf({ ...feats, ...o }, FEATURES, START), range: [from - 1, to - 1] };
}

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)!); } catch { return null; } };
const [options, setOptions] = createSignal(editorGenOf(read()));
export const editorGen = {
  options,
  set(o: GenerateOptions) {
    setOptions(o);
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* storage unavailable */ }
  },
};
