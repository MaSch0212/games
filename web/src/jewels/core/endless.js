// Jewels Endless: one level on demand, in a web worker of the page. A draw of features that gives no level for the
// difficulty makes way for another one. The first seed comes from the caller (no Math.random in core/).
import { FEATURES, generate } from './generator.js';
import { makeRng, pick as one } from './random.js';

/** What the Options offer. */
export const CUSTOM = FEATURES;
/** "Surprise me" also makes levels without any feature. */
const PLAIN_CHANCE = 0.12;

/** The features of a level: one, on harder levels often two. `pick`: from these alone (none: a plain level); `allow`: chance draws from these. */
export function featuresFor(rng, target, { allow, pick } = {}) {
  const from = pick ?? allow ?? CUSTOM;
  if (!from.length || (!pick && rng() < PLAIN_CHANCE)) return [];
  const first = one(rng, from), more = from.filter((f) => f !== first && f !== 'puzzle');
  return first === 'puzzle' || !more.length || target < 3 || rng() < 0.4 ? [first] : [first, one(rng, more)];
}

/** A level of tier `target`, or null when the time is up. */
export function generateLevel({ target, seed0, budgetMs = 15000, allow, pick, now = () => Date.now() }) {
  const end = now() + budgetMs, rng = makeRng(seed0);
  do {
    const level = generate({ tier: target, features: featuresFor(rng, target, { allow, pick }), seed: Math.floor(rng() * 2 ** 31) });
    if (level) return { ...level, exact: true };
  } while (now() < end);
  return null;
}
