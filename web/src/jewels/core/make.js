// A level for a wish (tier and features) from the first seed that gives one: for the campaign, Endless and the server.
import { generate } from './generator.js';

/** FNV-1a: a seed from a text. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
/** Most puzzles drawn are too easy to solve by luck, but quick to draw. */
const triesFor = (features) => (features.includes('puzzle') ? 400 : 60);
export function make({ tier, features, seed, tries = triesFor(features), taken = () => false }) {
  for (let n = 0; n < tries; n++) {
    const level = generate({ tier, features, seed: (seed + n * 7919) >>> 0 });
    if (level && !taken(level)) return level;
  }
  return null;
}
