// Bubbles: the character from Sokoban beside the cannon, in the same outfits. It works the cannon: pulls the lever when
// a shot goes off, hops and looks from the reserve to the cannon when the bubbles are swapped or reloaded, follows the
// aim with its eyes, smiles at a win and is shocked when the run is lost. Positions are in the renderer's canvas units
// (one bubble = 1); Sokoban's drawPlayer draws in pixels, so the character is drawn in CSS pixels.
import { drawPlayer, use } from '../../sokoban/game/paint.js';

export const PULL_MS = 480; // the lever: pulled with the shot, then back up
export const HOP_MS = 420; // a hop and a look across for a swap or a reload
const SIZE = 1.75; // the character's tile in canvas units (its body is about a third of it wide)
const LEVER = 0.95; // from the pivot to the knob
const REST = -0.4, PULLED = 0.6; // the lever's angle from upright (positive: towards the character)

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** The lever's angle and the character's lean for a pull `ms` ago (-1: none). */
function pullPose(ms) {
  if (ms < 0 || ms >= PULL_MS) return { angle: REST, lean: 0, squash: 0 };
  const p = ms / PULL_MS;
  if (p < 0.3) { const e = ease(p / 0.3); return { angle: REST + (PULLED - REST) * e, lean: -0.22 + 0.42 * e, squash: 0.12 * e }; }
  const e = ease((p - 0.3) / 0.7);
  return { angle: PULLED + (REST - PULLED) * e, lean: 0.2 * (1 - e), squash: 0.12 * (1 - e) };
}

/**
 * Draws the lever and the character. `at`: { x (the character's middle), floor, lever (the lever's pivot x) };
 * `now`; `anim`: { pullT0, hopT0, aim (degrees or null), mood ('happy', 'shock' or null) }; `px`: canvas units to CSS
 * pixels; `dpr`; `colors`: { metal, knob }.
 */
export function drawCrew(ctx, at, now, anim, px, dpr, colors) {
  const pull = pullPose(anim.pullT0 < 0 ? -1 : now - anim.pullT0);
  const hopMs = anim.hopT0 < 0 ? -1 : now - anim.hopT0;
  const hop = hopMs >= 0 && hopMs < HOP_MS ? hopMs / HOP_MS : -1;

  // the lever: a block on the floor, a rod and a red knob
  const lx = at.lever, ly = at.floor - 0.22;
  ctx.fillStyle = colors.metal[1];
  ctx.beginPath(); ctx.roundRect(lx - 0.24, at.floor - 0.3, 0.48, 0.3, 0.06); ctx.fill();
  ctx.fillStyle = colors.metal[0];
  ctx.fillRect(lx - 0.24, at.floor - 0.3, 0.48, 0.05);
  const kx = lx + Math.sin(pull.angle) * LEVER, ky = ly - Math.cos(pull.angle) * LEVER;
  ctx.strokeStyle = '#9aa4bd'; ctx.lineWidth = 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.fillStyle = colors.metal[0];
  ctx.beginPath(); ctx.arc(lx, ly, 0.08, 0, Math.PI * 2); ctx.fill();
  const knob = ctx.createRadialGradient(kx - 0.04, ky - 0.05, 0.01, kx, ky, 0.13);
  knob.addColorStop(0, '#ffa0a8'); knob.addColorStop(1, '#b8303e');
  ctx.fillStyle = knob;
  ctx.beginPath(); ctx.arc(kx, ky, 0.13, 0, Math.PI * 2); ctx.fill();

  // the character: leans into the pull, hops for a swap, looks where the cannon aims
  const t = SIZE, r = t * 0.33;
  let lift = 0, lookX = 0, lookY = 0.2, sway = 0;
  if (hop >= 0) {
    lift = Math.sin(Math.PI * hop) * 0.12;
    lookX = hop < 0.5 ? -1 : -1 + (hop - 0.5) * 2 * 0.6; // to the reserve, then back towards the cannon
    lookY = 0.45;
    sway = Math.sin(hop * Math.PI * 2) * 0.6;
  } else if (anim.aim != null) {
    const a = (anim.aim * Math.PI) / 180;
    lookX = Math.max(-1, Math.min(1, Math.cos(a) * 1.4 - 0.35));
    lookY = 0.1 - Math.sin(a) * 0.55;
  }
  if (pull.squash) { lookX = -0.8; lookY = 0.1; sway = pull.lean * 1.5; }
  const feet = at.floor - 0.02;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  use(ctx);
  const cx = at.x * px, py = (feet - r) * px;
  const o = {
    sx: 1 + pull.squash * 0.6, sy: 1 - pull.squash, lift, lookX, lookY, tilt: pull.lean + (hop >= 0 ? Math.sin(hop * Math.PI * 2) * 0.08 : 0),
    happy: anim.mood === 'happy', shock: anim.mood === 'shock' ? 1 : 0, sway, bob: lift * 3,
  };
  // its arm, reaching for the knob while it pulls (the body hides where it starts)
  if (pull.squash > 0.005 || (anim.pullT0 >= 0 && now - anim.pullT0 < PULL_MS)) {
    const bodyY = (feet - r - lift * t) * px;
    ctx.strokeStyle = '#3d86e8'; ctx.lineWidth = Math.max(2, 0.11 * px); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - r * 0.5 * px, bodyY); ctx.quadraticCurveTo((cx + kx * px) / 2, bodyY - 0.1 * px, kx * px + 0.08 * px, ky * px); ctx.stroke();
    ctx.fillStyle = '#5aa9ff';
    ctx.beginPath(); ctx.arc(kx * px + 0.08 * px, ky * px, 0.09 * px, 0, Math.PI * 2); ctx.fill();
  }
  drawPlayer(cx, py, t * px, 1, o);
  ctx.restore();
}

/** Whether the character or its lever is still moving. */
export const crewMoving = (anim, now) =>
  (anim.pullT0 >= 0 && now - anim.pullT0 < PULL_MS) || (anim.hopT0 >= 0 && now - anim.hopT0 < HOP_MS);
