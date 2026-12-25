// When each jewel of a clearing goes, and what throws it: the engine clears them all in one step, here special jewels go
// off one after the other and what they take goes with a little delay. Times are in ms from the start of the clearing.
import { AURORA, EMBER, PRISM, THUNDER } from '../core/cells.js';

/** A special jewel that was hit swells that long before it goes off. */
export const CHARGE_MS = 120;
/** From the bolt that strikes a Thunder to the lightning along its row and column, and how long that takes for a cell. */
export const STRIKE_MS = 90, ARC_MS = 48;
/** The fire of an Ember goes that fast, by cell. */
const FIRE_MS = 28;
/** From one jewel of a Prism to the next: this, less when there are many. */
const BEAM_MS = 85, BEAMS_MS = 950;
/** Nothing takes longer than that, however many go off. */
export const LONGEST_MS = 1700;

/**
 * What a special jewel does, alone or together with another one: the size of its fire (1: an Ember's), the rows and
 * columns its lightning runs along, whether that also takes the diagonals, whether it sends sunbeams.
 */
export function force(kind, other = 0) {
  const has = (k) => kind === k || other === k;
  if (has(PRISM)) return { fire: 0, wide: 0, diagonal: false, beams: true, aurora: false };
  if (has(AURORA)) return { fire: other ? 1.6 : 1.2, wide: other ? 5 : 3, diagonal: false, beams: false, aurora: true };
  return { fire: has(EMBER) ? (other === kind ? 1.7 : 1) : 0, wide: has(THUNDER) ? (has(EMBER) ? 3 : 1) : 0, diagonal: other === kind && kind === THUNDER, beams: false, aurora: false };
}

/**
 * The plan of an engine step. `at`: when each cell goes (one that is not in it: at once); `hit`: when a special jewel was
 * hit, before it goes off; `by`: the shot that takes a cell; `shots`: what goes off, when; `order` and `beams` of a Prism:
 * its jewels one after the other, and when the beam reaches each. `end`: when the last one goes. `cols`: the board's.
 */
export function plan(step, cols, random = Math.random) {
  const at = new Map(), hit = new Map(), by = new Map(), shots = [];
  const away = (a, b) => Math.max(Math.abs((a % cols) - (b % cols)), Math.abs(Math.floor(a / cols) - Math.floor(b / cols)));
  // one that is set off by another comes after it in `fired`, so its own time is known by then
  step.fired.forEach((f, n) => {
    if (n === 1 && step.fired[0].with != null) return; // goes off together with the first
    const t = (at.get(f.at) ?? 0) + CHARGE_MS, does = force(f.kind, f.with), shot = { at: f.at, t, kind: f.kind, does, order: [], beams: [] };
    hit.set(f.at, at.get(f.at) ?? 0);
    at.set(f.at, t);
    shots.push(shot);
    if (does.beams) {
      const left = [...f.took], gap = Math.min(BEAM_MS, BEAMS_MS / Math.max(1, left.length));
      while (left.length) shot.order.push(left.splice(Math.floor(random() * left.length), 1)[0]);
      shot.order.forEach((i, k) => { shot.beams.push(t + (k + 1) * gap); at.set(i, t + (k + 1) * gap); });
      at.set(f.at, t + (shot.order.length + 1) * gap); // it shines until its last beam is out
    } else for (const i of f.took) at.set(i, t + (does.wide ? STRIKE_MS + away(i, f.at) * ARC_MS : away(i, f.at) * FIRE_MS));
    for (const i of f.took) by.set(i, shot);
  });
  const last = Math.max(0, ...at.values()), k = last > LONGEST_MS ? LONGEST_MS / last : 1;
  if (k < 1) {
    for (const times of [at, hit]) for (const [i, t] of times) times.set(i, t * k);
    for (const s of shots) { s.t *= k; s.beams = s.beams.map((t) => t * k); }
  }
  return { at, hit, by, shots, end: last * k };
}

/** How long a jewel is on its way out and back after a push. */
export const KICK_MS = 620;
/** How far a push has moved a jewel after `ms`, from 0 to 1: out at once, back with a small swing past its place. */
export function swing(ms) {
  if (ms <= 0 || ms >= KICK_MS) return 0;
  if (ms < 70) return Math.sin((ms / 70) * (Math.PI / 2));
  const s = (ms - 70) / 1000;
  return Math.exp(-6.5 * s) * Math.cos(10.5 * s) * Math.min(1, (KICK_MS - ms) / 150);
}
/**
 * How far the shocks ({ x, y, t0, power, reach }, in cells) push what rests at (x, y): away from each, the closer the
 * more, and a little later the further off.
 */
export function pushed(shocks, x, y, t) {
  let dx = 0, dy = 0;
  for (const s of shocks) {
    const ax = x - s.x, ay = y - s.y, d = Math.hypot(ax, ay);
    if (d < 0.1 || d >= s.reach) continue;
    const far = s.power * (1 - d / s.reach) ** 1.4 * swing(t - s.t0 - d * 18);
    dx += (ax / d) * far; dy += (ay / d) * far;
  }
  const far = Math.hypot(dx, dy), most = 0.42;
  return far > most ? [(dx / far) * most, (dy / far) * most] : [dx, dy];
}
