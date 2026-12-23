// Bubbles: the character from Crates beside the cannon, in the same outfits. It works the cannon: pulls the lever on
// the cannon's side when a shot goes off, hops and looks from the reserve to the cannon when the bubbles are swapped or reloaded, follows the
// aim with its eyes, smiles at a win and is shocked when the run is lost. Positions are in the renderer's canvas units
// (one bubble = 1); Crates' drawPlayer draws in pixels, so the character is drawn in CSS pixels.
import { drawPlayer, use } from '../../crates/game/paint.js';

export const PULL_MS = 480; // the lever: pulled with the shot, then back up
export const WIN_MS = 1100; // the happy bounces at a win, as in Crates
export const PARTY_FADE_MS = 360; // the last bounce after the bubbles left have flown out
export const HOP_MS = 420;
const WINCE_MS = 360; // eyes squeezed shut (>.<) at the bang // a hop and a look across for a swap or a reload
const SIZE = 1.75; // the character's tile in canvas units (its body is about a third of it wide)
const LEVER = 0.62; // from the pivot to the knob
const REST = 0.3, PULLED = -1.05; // the lever's angle from upright (negative: towards the character)

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** The lever's angle and the character's lean for a pull `ms` ago (-1: none). */
function pullPose(ms) {
  if (ms < 0 || ms >= PULL_MS) return { angle: REST, lean: 0, squash: 0, reach: 0 };
  const p = ms / PULL_MS;
  if (p < 0.3) { const e = ease(p / 0.3); return { angle: REST + (PULLED - REST) * e, lean: 0.22 - 0.42 * e, squash: 0.12 * e, reach: 1 }; }
  const e = ease((p - 0.3) / 0.7);
  return { angle: PULLED + (REST - PULLED) * e, lean: -0.2 * (1 - e), squash: 0.12 * (1 - e), reach: 1 - e };
}

/**
 * The lever on the cannon's side: a bracket, a rod and a red knob. `at`: { lever: { x, y } (its pivot) }. Returns
 * where the knob is.
 */
function drawLever(ctx, at, angle, colors) {
  const { x: lx, y: ly } = at.lever;
  ctx.fillStyle = colors.metal[1];
  ctx.beginPath(); ctx.roundRect(lx - 0.13, ly - 0.08, 0.26, 0.3, 0.05); ctx.fill();
  const kx = lx + Math.sin(angle) * LEVER, ky = ly - Math.cos(angle) * LEVER;
  ctx.strokeStyle = '#aab3c9'; ctx.lineWidth = 0.065; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.fillStyle = colors.metal[0];
  ctx.beginPath(); ctx.arc(lx, ly, 0.075, 0, Math.PI * 2); ctx.fill();
  const knob = ctx.createRadialGradient(kx - 0.04, ky - 0.05, 0.01, kx, ky, 0.13);
  knob.addColorStop(0, '#ffa0a8'); knob.addColorStop(1, '#b8303e');
  ctx.fillStyle = knob;
  ctx.beginPath(); ctx.arc(kx, ky, 0.12, 0, Math.PI * 2); ctx.fill();
  return { kx, ky };
}

/**
 * Draws the lever and the character. `at`: { x (the character's middle), feet (where it stands), lever: { x, y } };
 * `now`; `anim`: { pullT0, hopT0, aim (degrees or null), mood ('happy', 'shock' or null), moodT0, partyEnd (happy bounces keep going until then) }; `px`: canvas units to CSS
 * pixels; `dpr`; `colors`: { metal }. `at.side`: 1: right of the cannon, -1: left of it; the reserve is beyond it.
 */
export function drawCrew(ctx, at, now, anim, px, dpr, colors) {
  const to = -at.side; // towards the cannon: 1 to the right
  const pull = pullPose(anim.pullT0 < 0 ? -1 : now - anim.pullT0);
  const hopMs = anim.hopT0 < 0 ? -1 : now - anim.hopT0;
  const hop = hopMs >= 0 && hopMs < HOP_MS ? hopMs / HOP_MS : -1;
  const { kx, ky } = drawLever(ctx, at, pull.angle * to, colors);

  // the character: leans into the pull, hops for a swap, looks where the cannon aims
  const t = SIZE, r = t * 0.33;
  let lift = 0, lookX = 0, lookY = 0.2, sway = 0;
  if (hop >= 0) {
    lift = Math.sin(Math.PI * hop) * 0.14;
    lookX = to * (hop < 0.45 ? -1 : Math.min(1, -1 + (hop - 0.45) * 4.5)); // down to the reserve, then over to the cannon
    lookY = hop < 0.45 ? 0.5 : -0.2;
    sway = Math.sin(hop * Math.PI * 2) * 0.6;
  } else if (anim.aim != null) {
    const a = (anim.aim * Math.PI) / 180;
    lookX = Math.max(-1, Math.min(1, Math.cos(a) * 1.2 + 0.35 * to));
    lookY = 0.1 - Math.sin(a) * 0.55;
  }
  if (pull.reach) { lookX = 0.8 * to; lookY = 0; sway = pull.lean * 1.5 * to; }
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  use(ctx);
  const cx = at.x * px, py = (at.feet - r) * px;
  const o = {
    sx: 1 + pull.squash * 0.6, sy: 1 - pull.squash, lift, lookX, lookY, tilt: pull.lean * to + (hop >= 0 ? Math.sin(hop * Math.PI * 2) * 0.08 : 0),
    happy: anim.mood === 'happy', shock: anim.mood === 'shock' ? 1 : 0, sway, bob: lift * 3,
  };
  if (!pull.reach && hop < 0) { // at rest: breathes and blinks now and then, like Crates' character
    const breathe = Math.sin(now / 420);
    o.sy *= 1 + 0.035 * breathe; o.sx *= 1 - 0.025 * breathe;
    if (!anim.blinkAt || now > anim.blinkAt) anim.blinkAt = now + 2200 + Math.random() * 3000;
    const b = anim.blinkAt - now;
    if (b < 130 && anim.mood !== 'shock') o.blink = Math.sin(Math.PI * (1 - b / 130));
  }
  const bang = anim.bangT0 >= 0 ? now - anim.bangT0 : -1;
  if (bang >= 0 && bang < WINCE_MS && anim.mood !== 'shock') { // the cannon goes off right beside it: >.< and a flinch
    o.wince = true; o.blink = 0;
    const f = Math.sin(Math.PI * Math.min(1, bang / 160)) * (1 - bang / WINCE_MS);
    o.sx *= 1 + 0.06 * f; o.sy *= 1 - 0.08 * f; o.tilt -= 0.06 * f * to; // ducks a little, away from the cannon
  }
  if (anim.mood === 'happy' && anim.moodT0 >= 0) { // a win: bounces that die down, like Crates' character at a win
    // partyEnd: they keep their height until then (the bubbles left fly out), then die down quickly
    const w = now - anim.moodT0, end = anim.partyEnd || 0, fade = end ? PARTY_FADE_MS : WIN_MS;
    const d = now - (end || anim.moodT0);
    if (w >= 0 && d < fade) {
      const b = Math.abs(Math.sin((Math.PI * w) / 360)) * (d < 0 ? 1 : 1 - d / fade);
      o.lift = 0.3 * b; o.sy = 1 + 0.1 * b; o.sx = 1 - 0.08 * b; o.bob = o.lift * 3; o.lookY = -0.3;
    }
  }
  drawPlayer(cx, py, t * px, 1, o);
  // its arm on the knob while it pulls
  if (pull.reach > 0.02) {
    const sy = (at.feet - r * (1 - pull.squash) - lift * t) * px, sx = cx + r * 0.75 * px * to;
    ctx.globalAlpha = Math.min(1, pull.reach * 3);
    ctx.strokeStyle = '#3d86e8'; ctx.lineWidth = Math.max(2, 0.12 * px); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + kx * px) / 2, (sy + ky * px) / 2 + 0.06 * px, kx * px - 0.05 * px * to, ky * px + 0.02 * px); ctx.stroke();
    ctx.fillStyle = '#5aa9ff';
    ctx.beginPath(); ctx.arc(kx * px - 0.05 * px * to, ky * px + 0.02 * px, 0.09 * px, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Whether the character or its lever is still moving. */
export const crewMoving = (anim, now) =>
  (anim.pullT0 >= 0 && now - anim.pullT0 < PULL_MS) || (anim.hopT0 >= 0 && now - anim.hopT0 < HOP_MS) ||
  (anim.bangT0 >= 0 && now - anim.bangT0 < WINCE_MS) ||
  (anim.mood === 'happy' && anim.moodT0 >= 0 && (anim.partyEnd ? now - anim.partyEnd < PARTY_FADE_MS : now - anim.moodT0 < WIN_MS));
