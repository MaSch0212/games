// The generator of a state: its number goes along in the state, so a level plays the same from the same moves.
/** The next number (0 to 1) and the state after it. */
export function draw(rng) {
  const a = (rng + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}
/** The same as a function that keeps its own state, for the tools and the generator. `at()` gives that state. */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => { const [v, b] = draw(a); a = b; return v; };
  next.at = () => a;
  return next;
}
export const randInt = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}
