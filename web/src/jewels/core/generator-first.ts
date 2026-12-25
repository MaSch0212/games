// For the generator's tests, which are three files so that they run side by side.
import { generate } from './generator.js';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
/** The first level the seeds from `from` on give. */
export function firstLevel(tier: number, features: Any, from = 1): Any {
  for (let seed = from; seed < from + 40; seed++) { const l = generate({ tier, features, seed }); if (l) return l; }
  throw new Error(`no level: tier ${tier}, ${features}`);
}
