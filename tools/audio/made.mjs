// The effects the app makes itself, from scratch (synth.mjs: nothing recorded, nothing downloaded).
// node tools/audio/made.mjs web/public/audio/sfx   writes them as MP3, levelled like every other effect (docs/audio.md).
//
// The app is a toy box: wooden blocks and a small xylophone for the interface and Crates, soft drops for Bubbles, cut
// stones and glass for Jewels, big blocks on stone for Escape, glass marbles in a wooden machine for Marbles, chimes for what is earned. What has a note is in F major, the key of the menu music (shared/audio.ts moves it to the key of
// the music that plays); what has none (steps, knocks, pops) varies its pitch instead. A run's notes stand 0.05 or 0.075 s apart: 0.075 s is a
// 32nd of the menu music (100 BPM). What is heard all the time has three takes, so it never repeats exactly.
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { analyze } from './analyze.mjs';
import { air, bubble, contact, finish, hz, random, room, sound, strike, wav } from './synth.mjs';

/** A bar's partials, [ratio, level, seconds to -60 dB]: a wooden xylophone's, tuned about two octaves apart. */
const bar = (ring) => [[1, 1, 0.17 * ring], [3.95, 0.36, 0.08 * ring], [9.3, 0.1, 0.025]];
/** One block struck: the bar, the hollow under it, and the mallet's touch. */
function block(out, rnd, t, note, amp = 1, ring = 1) {
  strike(out, { t, f: hz(note), modes: bar(ring), amp, soft: 0.0007 });
  strike(out, { t, f: hz(note) * 0.42, modes: [[1, 0.35, 0.05]], amp, soft: 0.001 });
  contact(out, { t, f: 1900, amp: 0.32 * amp, ms: 3, rnd });
}
/** notes: [seconds, note, level, how long it rings]; wet: how much of a small room is heard. */
function blocks(rnd, seconds, notes, wet = 0) {
  let x = sound(seconds);
  for (const [t, note, amp, ring] of notes) block(x, rnd, t, note, amp, ring);
  if (wet) x = room(x, { wet, t60: 0.3 });
  return finish(x);
}
const takes = (n, make) => Array.from({ length: n }, (_, k) => make(k));

/** A hollow wooden body: [Hz, level, seconds to -60 dB]. */
const BOX = [[262, 1, 0.13], [418, 0.8, 0.1], [702, 0.5, 0.07], [1180, 0.28, 0.045]];
const LATCH = [[880, 1, 0.05], [1490, 0.6, 0.035], [2650, 0.35, 0.02]];
/** A small stone: dense and dry, it hardly rings. */
const STONE = [[930, 1, 0.022], [1540, 0.7, 0.016], [2480, 0.4, 0.011]];
/** A cut stone on another: small and hard, with a short glassy edge. */
const GEM = [[1240, 1, 0.034], [1985, 0.55, 0.026], [3320, 0.28, 0.018]];
/** A glass marble against another or on wood: rounder than a cut stone, and gone as fast. */
const MARBLE = [[1050, 1, 0.032], [1690, 0.42, 0.022], [2730, 0.16, 0.013]];
/** A big wooden block on a stone floor. */
const LOG = [[188, 0.8, 0.1], [322, 1, 0.085], [545, 0.75, 0.06], [910, 0.42, 0.035]];
/** Something without a note, struck: a body, higher or lower, with the touch that struck it. */
function knock(out, rnd, t, body, { amp = 1, pitch = 1, touch = 0.4, at = 1500, ms = 4, soft = 0.001 } = {}) {
  // no two alike: every partial a little higher or lower, louder or softer
  strike(out, { t, f: 1, modes: body.map(([f, a, t60]) => [f * pitch * (1 + (rnd() - 0.5) * 0.05), a * (0.8 + rnd() * 0.4), t60 * (0.85 + rnd() * 0.3)]), amp, soft });
  contact(out, { t, f: at * pitch, amp: touch * amp, ms, rnd });
}
/** A chime: a tine over a block, warm, with a second one nearly in tune beside it. */
function chime(out, rnd, t, note, amp = 1, ring = 1) {
  strike(out, { t, f: hz(note), modes: [[1, 1, 0.5 * ring], [2.002, 0.2, 0.3 * ring], [5.41, 0.14, 0.09 * ring]], amp, soft: 0.001 });
  strike(out, { t, f: hz(note) * 1.0024, modes: [[1, 0.35, 0.5 * ring]], amp, soft: 0.002 });
  contact(out, { t, f: 2300, amp: 0.14 * amp, ms: 2.5, rnd });
}
/** A cut glass that rings: thinner and clearer than a chime, without wood under it. */
function glass(out, rnd, t, note, amp = 1, ring = 1) {
  strike(out, { t, f: hz(note), modes: [[1, 1, 0.32 * ring], [2.76, 0.2, 0.13 * ring], [5.4, 0.06, 0.05 * ring]], amp, soft: 0.0012 });
  strike(out, { t, f: hz(note) * 1.003, modes: [[1, 0.3, 0.32 * ring]], amp, soft: 0.002 });
  contact(out, { t, f: 3100, amp: 0.1 * amp, ms: 1.2, rnd });
}
/** Soft against soft: one round low body, hardly a touch, and no noise above it (that sounds crunchy). */
function soft(out, rnd, t, f, { amp = 1, ring = 1 } = {}) {
  for (const [ratio, a, t60] of [[1, 1, 0.095], [1.59, 0.24, 0.05], [2.14, 0.09, 0.035]])
    bubble(out, { t, from: f * ratio * 1.1, to: f * ratio, bend: 0.014, attack: 0.003, t60: t60 * ring * (0.95 + rnd() * 0.1), amp: amp * a, round: 0 });
  contact(out, { t, f: f * 210 / 238, amp: 0.35 * amp, ms: 5, q: 1.2, rnd });
}
/**
 * A soft skin tapped: a rubber ball, a bubble. Its partials stand as a drum's do, not at whole multiples; it gives way at the
 * first moment (a little higher) and what touches it is soft.
 */
function skin(out, rnd, t, f, { amp = 1, t60 = 0.06, touch = 0.5, ms = 5, soft = 0.002 } = {}) {
  for (const [ratio, a, ring] of [[1, 1, 1], [1.59, 0.5, 0.75], [2.14, 0.3, 0.6], [2.3, 0.22, 0.5], [2.92, 0.12, 0.4]]) {
    const p = f * ratio * (1 + (rnd() - 0.5) * 0.04);
    bubble(out, { t, from: p * 1.12, to: p, bend: 0.012, attack: soft, t60: t60 * ring * (0.85 + rnd() * 0.3), amp: amp * a * (0.75 + rnd() * 0.5), round: 0 });
  }
  contact(out, { t, f: f * 2.6, amp: touch * amp, ms, q: 0.8, rnd });
}
const played = (seconds, f, { wet = 0, t60 = 0.3, ...o } = {}) => { let x = sound(seconds); f(x); if (wet) x = room(x, { wet, t60 }); return finish(x, o); };
const drop = (out, t, from, to, o = {}) => bubble(out, { t, from: typeof from === 'string' ? hz(from) : from, to: typeof to === 'string' ? hz(to) : to, ...o });

/**
 * Where each sound starts in one long row of random numbers. A sound that is changed leaves all others as they are, to the
 * byte; a new one takes a start of its own (any number not here).
 */
const START = { undo: 0, restart: 1588, tip: 6628, stuck: 7952, step: 10610, push: 18595, bump: 75645, target: 82806, pickup: 85332, click: 86656, blast: 96028, bonus: 116704, star: 117366, win: 125076, lose: 134208 };
const from = (n) => random((41 + n * 0x6d2b79f5) % 2 ** 32);

/** The levels, the games and the win screen: id -> its takes. */
function games() {
  const all = {
    // ---- every level: back is heard backwards (the block's ring first, then its knock) ----
    undo: (r) => [played(0.24, (x) => { const y = sound(0.13); block(y, r, 0, 'F5', 1, 0.7); y.reverse(); y.forEach((v, i) => { x[i] += 0.9 * v; }); block(x, r, 0.125, 'C5', 0.55, 0.5); })],
    restart: (r) => [played(0.6, (x) => {
      const y = sound(0.36);
      ['F5', 'A5', 'C6', 'F6'].forEach((n, k) => block(y, r, k * 0.075, n, 0.9 - 0.12 * k, 0.7));
      y.reverse(); y.forEach((v, i) => { x[i] += 0.8 * v; });
      block(x, r, 0.37, 'F4', 1, 1);
    }, { wet: 0.06 })],
    // over the edge, the air of the fall, and the landing deep down, where it tumbles once more
    fall: () => takes(2, (k) => { const r = random(60 + k), p = [1, 0.94][k]; return played(0.75, (x) => {
      contact(x, { t: 0, f: 620 * p, amp: 0.35, ms: 9, rnd: r });
      air(x, { t: 0.01, from: 760 * p, to: 210 * p, bend: 0.24, q: 2.6, attack: 0.05, hold: 0.09, t60: 0.16, amp: 0.42, rnd: r });
      knock(x, r, 0.23, BOX, { amp: 1, pitch: 0.52 * p, touch: 0.5, at: 1100, ms: 9 });
      contact(x, { t: 0.23, f: 170, amp: 0.7, ms: 22, q: 0.8, rnd: r });
      knock(x, r, 0.315 + r() * 0.01, BOX, { amp: 0.34, pitch: 0.6 * p, touch: 0.35, at: 1100, ms: 7 });
      knock(x, r, 0.375 + r() * 0.01, BOX, { amp: 0.14, pitch: 0.57 * p, touch: 0.3, at: 1100, ms: 6 });
    }, { wet: 0.2, t60: 0.38 }); }),
    tip: (r) => [played(0.7, (x) => { chime(x, r, 0, 'C6', 0.6, 0.5); chime(x, r, 0.075, 'A6', 1, 1); }, { wet: 0.14 })],
    stuck: (r) => [played(0.6, (x) => { block(x, r, 0, 'C5', 0.9, 0.9); block(x, r, 0.15, 'A4', 1, 1.5); knock(x, r, 0.15, BOX, { amp: 0.25, pitch: 0.8, touch: 0 }); }, { wet: 0.08 })],
    // ---- Crates: everything is wood ----
    step: (r) => takes(5, (k) => played(0.2, (x) => knock(x, r, 0, [[395, 1, 0.055], [640, 0.45, 0.04], [1010, 0.15, 0.025]], { pitch: [1, 1.07, 0.95, 1.03, 0.98][k], touch: 0.25, at: 1000, ms: 6, soft: 0.002 }))),
    push: (r) => takes(5, (k) => played(0.26, (x) => {
      const p = [1, 1.05, 0.96, 1.02, 0.93][k];
      knock(x, r, 0, BOX, { pitch: p, touch: 0.45 });
      for (let j = 0; j < 5; j++) contact(x, { t: 0.02 + j * 0.014 + r() * 0.006, f: (620 + r() * 260) * p, amp: 0.13 * (1 - j * 0.15), ms: 7, rnd: r }); // it slides on
      knock(x, r, 0.1, BOX, { amp: 0.22, pitch: p * 1.12, touch: 0.2 });
    })),
    bump: (r) => takes(3, (k) => played(0.24, (x) => { const p = [1, 1.06, 0.94][k]; drop(x, 0, 210 * p, 118 * p, { bend: 0.05, attack: 0.002, t60: 0.14, round: 0.3 }); knock(x, r, 0, [[330, 0.5, 0.06], [505, 0.25, 0.04]], { pitch: p, touch: 0.35, at: 480, ms: 9, soft: 0.002 }); })),
    target: (r) => [played(0.65, (x) => { knock(x, r, 0, BOX, { amp: 0.4, touch: 0.2 }); block(x, r, 0.012, 'F5', 0.7, 1.6); chime(x, r, 0.02, 'F6', 0.55, 1); }, { wet: 0.1 })],
    pickup: (r) => [played(0.32, (x) => { chime(x, r, 0, 'C6', 0.6, 0.3); chime(x, r, 0.04, 'F6', 1, 0.55); }, { wet: 0.05 })],
    click: (r) => [played(0.2, (x) => { knock(x, r, 0, LATCH, { touch: 0.4, at: 2100, ms: 2.5 }); knock(x, r, 0.05, LATCH, { amp: 0.8, pitch: 0.72, touch: 0.4, at: 2100, ms: 2.5 }); })],
    // drawn away: a breath through a hollow, higher in quickening pulses, and gone. As long as the jump on the board (160 ms,
    // then its glow), with nothing at the end: a tap there sounds like something dropped
    teleport: () => takes(2, (j) => { const r = random(70 + j), p = [1, 1.05][j]; return played(0.36, (x) => {
      let t = 0;
      for (let k = 0; k < 5; k++) {
        const last = k === 4, gap = (0.05 - k * 0.005) * (0.96 + r() * 0.08), f = 250 * p * 1.27 ** k;
        const o = { t, bend: last ? 0.07 : gap, attack: gap * 0.35, hold: gap * 0.15, t60: last ? 0.13 : gap * 1.5, rnd: r }, amp = 0.6 + 0.08 * k;
        air(x, { ...o, from: f * 0.92, to: f * (last ? 1.45 : 1.2), q: 17, amp });
        air(x, { ...o, from: f * 2.2, to: f * (last ? 3.6 : 2.9), q: 7, amp: amp * 0.3 }); // the hollow's second, wider tone
        air(x, { ...o, from: f * 5, to: f * 7, q: 1.6, amp: amp * 0.1 }); // and the draught
        t += gap;
      }
    }, { wet: 0.12, t60: 0.2 }); }),
    // a spark, not a siren: a crackle that thins out, and the box that stays where it is
    zap: () => takes(2, (j) => { const r = random(80 + j); return played(0.34, (x) => {
      for (let k = 0, t = 0; k < 15; k++) {
        const fade = 1 - k / 17;
        contact(x, { t, f: (1500 + r() * 2300) * (0.6 + 0.4 * fade), amp: (0.45 + r() * 0.75) * fade, ms: 0.8 + r() * 1.6, q: 2.2, rnd: r });
        t += 0.0035 + r() * 0.006 + k * 0.0007;
      }
      air(x, { t: 0, from: 2100, to: 900, bend: 0.09, q: 2, attack: 0.003, hold: 0.02, t60: 0.11, amp: 0.2, rnd: r });
      knock(x, r, 0.004, BOX, { amp: 0.75, pitch: 0.92, touch: 0.4 });
    }); }),
    // over the ice: a smooth hiss with a glassy edge that swells and thins out, as long as a slide of a few cells
    glide: () => takes(3, (k) => { const r = random(130 + k), p = [1, 1.07, 0.94][k]; return played(0.42, (x) => {
      air(x, { t: 0, from: 1900 * p, to: 2900 * p, bend: 0.22, q: 1.8, attack: 0.05, hold: 0.07, t60: 0.24, amp: 0.7, rnd: r });
      air(x, { t: 0.01, from: 4300 * p, to: 3700 * p, bend: 0.25, q: 9, attack: 0.07, hold: 0.04, t60: 0.2, amp: 0.22, rnd: r });
      air(x, { t: 0, from: 420 * p, to: 520 * p, bend: 0.2, q: 1.5, attack: 0.03, hold: 0.06, t60: 0.18, amp: 0.3, rnd: r }); // its weight on the ice
      for (let j = 0; j < 5; j++) contact(x, { t: 0.02 + j * 0.04 + r() * 0.03, f: 3000 + r() * 1500, amp: 0.1 + r() * 0.1, ms: 0.8, q: 2, rnd: r });
    }); }),
    // the floor gives way: small stones break off and trickle down after each other
    crumble: () => takes(3, (k) => { const r = random(140 + k); return played(0.5, (x) => {
      contact(x, { t: 0, f: 520, amp: 0.8, ms: 14, q: 0.8, rnd: r });
      knock(x, r, 0, STONE, { amp: 0.9, pitch: 0.42, touch: 0.5, at: 1500, ms: 4 });
      for (let j = 0, t = 0.018; j < 13; j++) {
        knock(x, r, t, STONE, { amp: (0.35 + r() * 0.65) * (1 - j / 16), pitch: 0.55 + r() * 0.6, touch: 0.5, at: 1900, ms: 1.5 + r() * 2 });
        t += 0.008 + r() * 0.02 + j * 0.0022;
      }
    }, { wet: 0.08, t60: 0.25 }); }),
    // a brush full of paint: put down wet, and drawn across
    paint: () => takes(3, (k) => { const r = random(150 + k), p = [1, 1.08, 0.93][k]; return played(0.36, (x) => {
      soft(x, r, 0, 300 * p, { amp: 0.7, ring: 0.6 });
      air(x, { t: 0, from: 380 * p, to: 900 * p, bend: 0.05, q: 4, attack: 0.006, t60: 0.07, amp: 0.55, rnd: r }); // the splat
      for (let j = 0; j < 7; j++) { // the bristles let go in small strokes, never quite evenly
        const u = j / 6, f = (850 + 750 * Math.sin(Math.PI * u * 0.8)) * p;
        air(x, { t: 0.03 + j * 0.021 + r() * 0.006, from: f, to: f * 1.12, bend: 0.03, q: 2.2, attack: 0.012, t60: 0.05, amp: (0.3 + r() * 0.12) * (1 - 0.65 * u), rnd: r });
      }
    }, { top: 4500 }); }),
    // ---- Bubbles: soft drops ----
    // a toy cannon: a round thump, the hollow barrel, a puff of air, and the bubble on its way
    shoot: () => [played(0.36, (x) => {
      drop(x, 0, 235, 82, { bend: 0.06, attack: 0.003, hold: 0.015, t60: 0.2, round: 0.4 });
      strike(x, { f: 1, modes: [[292, 0.75, 0.11], [545, 0.38, 0.07]], soft: 0.003 });
      contact(x, { t: 0, f: 380, amp: 0.75, ms: 20, q: 0.8, rnd: random(43) });
      drop(x, 0.03, 340, 760, { bend: 0.08, attack: 0.02, t60: 0.1, amp: 0.2 });
    }, { drive: 1.2, top: 3500 })],
    bounce: () => takes(3, (k) => { const r = random(90 + k); return played(0.2, (x) => {
      skin(x, r, 0, [560, 590, 535][k], { t60: 0.055, touch: 0.65, ms: 3, soft: 0.0012 }); // a rubber ball on the wooden wall
      knock(x, r, 0.0005, BOX, { amp: 0.3, pitch: 1.35, touch: 0.1 });
    }); }),
    land: () => takes(3, (k) => played(0.2, (x) => soft(x, random(100 + k), 0, 238 * [1, 1.06, 0.95][k]), { top: 1800 })),
    // bubbles that lost their hold: a handful tumbling away, each a little lower and further off
    drop: () => takes(3, (k) => { const r = random(160 + k); return played(0.62, (x) => {
      for (let j = 0, t = 0; j < 7; j++) {
        soft(x, r, t, 480 * 0.885 ** j * (0.93 + r() * 0.14), { amp: (0.75 + r() * 0.3) * (1 - j * 0.09), ring: 0.75 });
        t += 0.038 + r() * 0.03;
      }
      air(x, { t: 0.01, from: 700, to: 260, bend: 0.3, q: 1.6, attack: 0.06, hold: 0.06, t60: 0.25, amp: 0.13, rnd: r });
    }, { wet: 0.12, t60: 0.3, top: 2600 }); }),
    // ice gives: a small crack, and a drip into the wet
    melt: () => takes(2, (k) => { const r = random(170 + k), p = [1, 1.07][k]; return played(0.42, (x) => {
      for (const [t, a] of [[0, 1], [0.009, 0.5], [0.021, 0.7], [0.038, 0.3]]) {
        contact(x, { t: t + r() * 0.003, f: (2700 + r() * 1300) * p, amp: 0.7 * a, ms: 1, q: 1.4, rnd: r });
        strike(x, { t, f: 1, modes: [[2130 * p * (0.95 + r() * 0.1), 0.16 * a, 0.03], [3390 * p, 0.09 * a, 0.02]] });
      }
      contact(x, { t: 0.125, f: 1500 * p, amp: 0.3, ms: 1.5, rnd: r });
      air(x, { t: 0.127, from: 640 * p, to: 1050 * p, bend: 0.03, q: 14, attack: 0.004, t60: 0.08, amp: 0.7, rnd: r });
      skin(x, r, 0.126, 610 * p, { amp: 0.4, t60: 0.05, touch: 0.1, ms: 2 });
    }, { wet: 0.22, t60: 0.4 }); }),
    // the bubbles set as stone: a dry grinding, and the weight that closes it
    stone: () => takes(2, (k) => { const r = random(180 + k), p = [1, 0.94][k]; return played(0.55, (x) => {
      for (let j = 0, t = 0; j < 11; j++) {
        knock(x, r, t, STONE, { amp: 0.25 + 0.05 * j, pitch: (0.62 - 0.028 * j) * p * (0.9 + r() * 0.2), touch: 0.7, at: 1300, ms: 4 + r() * 4 });
        t += 0.011 + r() * 0.008;
      }
      knock(x, r, 0.18, [[148, 1, 0.13], [236, 0.8, 0.09], [391, 0.55, 0.06], [640, 0.3, 0.035]], { amp: 1.3, pitch: p, touch: 0.8, at: 520, ms: 16, soft: 0.0015 });
      knock(x, r, 0.262, STONE, { amp: 0.22, pitch: 0.5, touch: 0.5 });
    }, { wet: 0.1, t60: 0.3, drive: 1.3 }); }),
    // a skin that snaps: a crack, and the air that shoots out through a hollow that is gone at once
    pop: () => takes(4, (k) => { const r = random(110 + k), p = [1, 1.1, 0.92, 1.04][k]; return played(0.2, (x) => {
      contact(x, { t: 0, f: 2700 * p, amp: 0.5, ms: 1.1, q: 0.8, rnd: r });
      air(x, { t: 0, from: 520 * p, to: 1500 * p, bend: 0.03, q: 5, attack: 0.001, hold: 0.006, t60: 0.055, amp: 0.75, rnd: r });
      skin(x, r, 0, 470 * p, { amp: 0.75, t60: 0.045, touch: 0.2, ms: 2, soft: 0.0008 });
    }); }),
    blast: (r) => takes(3, (k) => played(0.6, (x) => {
      const p = [1, 1.08, 0.92][k];
      drop(x, 0, 190 * p, 62 * p, { bend: 0.16, attack: 0.003, hold: 0.03, t60: 0.36, round: 0.45 });
      contact(x, { t: 0, f: 330 * p, amp: 1.1, ms: 26, q: 0.7, rnd: r });
      for (let j = 0; j < 4; j++) drop(x, 0.07 + j * 0.045 + r() * 0.02, 420 + r() * 300, 800 + r() * 500, { bend: 0.025, t60: 0.06, amp: 0.2 - j * 0.03 }); // drops flying off
    }, { wet: 0.1, t60: 0.4, drive: 1.4 })),
    // out of the barrel, past each other, into it
    swap: () => takes(2, (k) => { const r = random(120 + k), p = [1, 1.05][k]; return played(0.32, (x) => {
      skin(x, r, 0, 520 * p, { amp: 0.7, t60: 0.05, touch: 0.5, ms: 4 });
      air(x, { t: 0.01, from: 600, to: 1350, bend: 0.08, q: 2, attack: 0.035, t60: 0.06, amp: 0.24, rnd: r });
      skin(x, r, 0.092, 370 * p, { amp: 1, t60: 0.075, touch: 0.55, ms: 5 });
      knock(x, r, 0.093, BOX, { amp: 0.2, pitch: 0.9, touch: 0.1 });
    }); }),
    bonus: (r) => [played(0.3, (x) => { drop(x, 0, 'C5', 'F5', { bend: 0.025, t60: 0.16 }); chime(x, r, 0.012, 'F6', 0.28, 0.5); })],
    // ---- Hive ----
    // a cell of honey opened: it lets go with a small sticky smack, and a round warm drop hangs on
    honey: () => takes(3, (k) => { const r = random(190 + k); return played(0.3, (x) => {
      air(x, { t: 0, from: 900 + 60 * k, to: 1500, bend: 0.018, q: 4, attack: 0.002, t60: 0.03, amp: 0.4, rnd: r });
      contact(x, { t: 0, f: 1250, amp: 0.25, ms: 2, rnd: r });
      strike(x, { t: 0.014 + 0.001 * k, f: hz('C5'), modes: [[1, 1, 0.17 + 0.015 * k], [2, 0.3, 0.09], [3.01, 0.1, 0.05]], soft: 0.0025 });
      strike(x, { t: 0.014, f: hz('C4'), modes: [[1, 0.4, 0.1]], soft: 0.004 });
    }, { wet: 0.05, top: 4500 }); }),
    // ---- Jewels: cut stones and glass ----
    // one jewel picked up from its place
    gem: () => takes(3, (k) => { const r = random(200 + k), p = [1, 1.06, 0.95][k]; return played(0.2, (x) => {
      knock(x, r, 0, GEM, { amp: 0.9, pitch: p, touch: 0.2, at: 2200, ms: 2 });
      knock(x, r, 0.022, GEM, { amp: 0.3, pitch: p * 1.18, touch: 0.15, at: 2200, ms: 1.5 });
    }, { top: 5000 }); }),
    // two of them past each other, as long as they take on the board (170 ms): apart, along, and each into its new place
    trade: () => takes(3, (k) => { const r = random(210 + k), p = [1, 1.05, 0.95][k]; return played(0.3, (x) => {
      knock(x, r, 0, GEM, { amp: 0.4, pitch: p * 1.1, touch: 0.2, at: 2000, ms: 2 });
      air(x, { t: 0.01, from: 900 * p, to: 1300 * p, bend: 0.1, q: 3, attack: 0.045, hold: 0.02, t60: 0.06, amp: 0.13, rnd: r });
      knock(x, r, 0.128, GEM, { amp: 0.9, pitch: p * 0.86, touch: 0.3, at: 1700, ms: 2.5 });
      knock(x, r, 0.15, GEM, { amp: 0.6, pitch: p * 0.98, touch: 0.2, at: 1700, ms: 2 });
      strike(x, { t: 0.128, f: 1, modes: [[415 * p, 0.45, 0.05]], soft: 0.002 }); // the tray under them
    }, { top: 5000 }); }),
    // three in a line ring, one right after the other. Only F, so it stays in key on every step of a cascade
    match: () => takes(3, (k) => { const r = random(220 + k); return played(0.55, (x) => {
      strike(x, { t: 0, f: hz('F5'), modes: [[1, 0.5, 0.14]], soft: 0.003 });
      [0.5, 0.75, 1].forEach((a, j) => glass(x, r, j * (0.03 + 0.003 * k), 'F6', a, 0.7 + 0.25 * j));
    }, { wet: 0.12, t60: 0.35 }); }),
    // one jewel lands on another: a single glassy clink, as it is heard for each that lands. No body under it: that is wood
    settle: () => takes(3, (k) => { const r = random(230 + k), f = 2350 * [1, 1.08, 0.93][k]; return played(0.26, (x) => {
      strike(x, { t: 0, f, modes: [[1, 1, 0.13], [1.013, 0.45, 0.11], [2.32, 0.42, 0.07], [4.25, 0.14, 0.035]].map(([n, a, t60]) => [n, a * (0.85 + r() * 0.3), t60]), soft: 0.0004 });
      contact(x, { t: 0, f: 4200, amp: 0.12, ms: 0.8, q: 1.5, rnd: r });
    }, { wet: 0.06, t60: 0.25, top: 9000 }); }),
    // lightning: it cracks, and the sky rolls after it
    thunder: () => takes(2, (k) => { const r = random(240 + k), p = [1, 0.92][k]; return played(1.05, (x) => {
      for (const [t, a] of [[0, 1], [0.011, 0.6], [0.026, 0.85], [0.047, 0.45]]) contact(x, { t: t + r() * 0.004, f: (1500 + r() * 900) * p, amp: 1.5 * a, ms: 3.5, q: 0.8, rnd: r });
      air(x, { t: 0.004, from: 1700 * p, to: 380 * p, bend: 0.2, q: 0.9, attack: 0.004, hold: 0.04, t60: 0.28, amp: 1, rnd: r });
      drop(x, 0.02, 150 * p, 58 * p, { bend: 0.14, attack: 0.006, hold: 0.04, t60: 0.4, amp: 0.5, round: 0.5 });
      for (let j = 0, t = 0.14; j < 6; j++) { contact(x, { t, f: (430 - 30 * j) * p * (0.85 + r() * 0.3), amp: 0.75 * (1 - j / 7), ms: 26 + r() * 16, q: 0.9, rnd: r }); t += 0.07 + r() * 0.055; }
    }, { wet: 0.16, t60: 0.6, drive: 1.4, top: 4500 }); }),
    // light broken into its colours: a row of glasses up two octaves, over a breath
    prism: () => [played(1, (x) => { const r = random(250);
      ['F5', 'A5', 'C6', 'F6', 'A6', 'C7'].forEach((n, k) => glass(x, r, k * 0.0375, n, 0.75 - 0.07 * k, 1.5));
      air(x, { t: 0, from: 1100, to: 2800, bend: 0.25, q: 3, attack: 0.09, hold: 0.06, t60: 0.3, amp: 0.1, rnd: r });
    }, { wet: 0.22, t60: 0.5 })],
    // a paper lantern drifts off: flutters, each lower, softer and further away
    away: () => [played(0.85, (x) => { const r = random(260);
      for (let k = 0, t = 0; k < 6; k++) {
        const f = 620 * 0.9 ** k, amp = 0.85 * 0.76 ** k;
        soft(x, r, t, f * 0.62, { amp: amp * 0.55, ring: 0.8 });
        air(x, { t, from: f, to: f * 0.86, bend: 0.08, q: 6, attack: 0.022, hold: 0.01, t60: 0.1, amp, rnd: r });
        t += 0.085 + 0.012 * k;
      }
    }, { wet: 0.3, t60: 0.5, top: 3200 })],
    // the whole tray poured out and back in, as long as it takes on the board (420 ms)
    shuffle: () => takes(2, (k) => { const r = random(270 + k); return played(0.62, (x) => {
      for (let j = 0; j < 30; j++) {
        const t = 0.43 * (j / 29) ** 0.9 + r() * 0.012, u = t / 0.44;
        knock(x, r, t, GEM, { amp: (0.35 + r() * 0.5) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12))), pitch: 0.65 + r() * 0.55, touch: 0.2, at: 1700, ms: 2 });
      }
      strike(x, { t: 0.43, f: 1, modes: [[330, 0.6, 0.06], [505, 0.3, 0.04]], soft: 0.0025 });
    }, { wet: 0.06, top: 4200 }); }),
    // ---- Escape: big wooden blocks on stone ----
    block: () => takes(3, (k) => { const r = random(280 + k), p = [1, 1.06, 0.94][k]; return played(0.26, (x) => {
      knock(x, r, 0, LOG, { pitch: p, touch: 0.5, at: 900, ms: 7, soft: 0.0015 });
      knock(x, r, 0.028, LOG, { amp: 0.28, pitch: p * 1.2, touch: 0.3, at: 900, ms: 5 }); // its other edge
    }, { top: 4000 }); }),
    // along the floor, a cell at a time
    rub: () => takes(5, (k) => { const r = random(290 + k), p = [1, 1.08, 0.93, 1.04, 0.97][k]; return played(0.2, (x) => {
      air(x, { t: 0, from: 430 * p, to: 540 * p, bend: 0.06, q: 1.6, attack: 0.018, hold: 0.012, t60: 0.07, amp: 0.7, rnd: r });
      for (let j = 0; j < 3; j++) knock(x, r, 0.012 + j * 0.017 + r() * 0.005, LOG, { amp: 0.2 - j * 0.05, pitch: 1.25 * p, touch: 0.5, at: 700, ms: 5, soft: 0.002 });
    }, { top: 2400 }); }),
    // out through its gate: it goes in with a knock, runs over the rollers, faster and further off, and is gone (380 ms)
    leave: () => takes(3, (k) => { const r = random(300 + k), p = [1, 1.05, 0.95][k]; return played(0.5, (x) => {
      knock(x, r, 0, LOG, { amp: 0.85, pitch: 1.15 * p, touch: 0.4, at: 1000, ms: 6 });
      for (let j = 0, t = 0.045; j < 8; j++) { knock(x, r, t, BOX, { amp: 0.5 * (1 - j / 9), pitch: (1.05 + 0.05 * j) * p, touch: 0.35, at: 1300, ms: 3 }); t += 0.044 - 0.0025 * j; }
      air(x, { t: 0.02, from: 380 * p, to: 980 * p, bend: 0.26, q: 2.4, attack: 0.09, hold: 0.05, t60: 0.22, amp: 0.5, rnd: r });
    }, { wet: 0.1, t60: 0.3, top: 4200 }); }),
    // its outer layer splits, and the two halves drop beside it
    peel: () => takes(2, (k) => { const r = random(310 + k), p = [1, 1.07][k]; return played(0.36, (x) => {
      for (const [t, a] of [[0, 1], [0.012, 0.6], [0.021, 0.8]]) contact(x, { t: t + r() * 0.003, f: 1500 * p * (0.85 + r() * 0.3), amp: 0.75 * a, ms: 2, q: 1.2, rnd: r });
      knock(x, r, 0.022, BOX, { amp: 0.8, pitch: 1.3 * p, touch: 0.3 });
      knock(x, r, 0.115, BOX, { amp: 0.5, pitch: 1.62 * p, touch: 0.3 });
      knock(x, r, 0.158, BOX, { amp: 0.36, pitch: 1.45 * p, touch: 0.25 });
    }, { top: 4800 }); }),
    // a crate falls apart: it bursts, and its boards clatter down
    smash: () => takes(2, (k) => { const r = random(320 + k); return played(0.62, (x) => {
      knock(x, r, 0, LOG, { amp: 1, pitch: 0.95, touch: 0.7, at: 850, ms: 11 });
      for (const t of [0.004, 0.017, 0.031]) contact(x, { t: t + r() * 0.004, f: 1300 + r() * 700, amp: 0.7, ms: 2.5, q: 1, rnd: r });
      for (let j = 0, t = 0.06; j < 8; j++) { knock(x, r, t, BOX, { amp: (0.45 + r() * 0.4) * (1 - j / 10), pitch: 0.85 + r() * 0.85, touch: 0.35, at: 1300, ms: 4 }); t += 0.022 + r() * 0.035 + j * 0.004; }
    }, { wet: 0.08, t60: 0.28, top: 4800 }); }),
    // a shutter runs down its groove and closes (240 ms on the board)
    gate: () => takes(2, (k) => { const r = random(330 + k), p = [1, 1.06][k]; return played(0.32, (x) => {
      for (let j = 0; j < 6; j++) knock(x, r, j * 0.021 + r() * 0.004, BOX, { amp: 0.16 + 0.03 * j, pitch: (1.35 + 0.04 * j) * p, touch: 0.45, at: 1400, ms: 3 });
      knock(x, r, 0.142, BOX, { amp: 1, pitch: 0.82 * p, touch: 0.45, at: 1200, ms: 5 });
      knock(x, r, 0.172, BOX, { amp: 0.25, pitch: 1.05 * p, touch: 0.2 });
    }, { top: 4500 }); }),
    // ---- Marbles: glass balls in a wooden machine ----
    // a boxful runs through the funnel: they rattle against each other and the wood, thickest in the middle, the last few on their own
    'marble-pour': () => takes(3, (k) => { const r = random(340 + k); return played(0.8, (x) => {
      const n = 26 + 2 * k;
      for (let j = 0; j < n; j++) {
        const u = j / (n - 1), t = 0.66 * (u < 0.8 ? u * 0.86 : 0.688 + (u - 0.8) * 1.56) + r() * 0.012;
        knock(x, r, t, MARBLE, { amp: (0.35 + r() * 0.55) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.85))), pitch: (0.72 + r() * 0.5) * (1.08 - 0.16 * u), touch: 0.18, at: 1700, ms: 1.6 });
        if (j % 3 === 0) knock(x, r, t + 0.004, BOX, { amp: 0.3 * (1 - 0.5 * u), pitch: 1.25 + r() * 0.35, touch: 0.2, at: 1200, ms: 3 }); // the funnel's wood
      }
      air(x, { t: 0, from: 620, to: 880, bend: 0.4, q: 1.8, attack: 0.09, hold: 0.25, t60: 0.25, amp: 0.12, rnd: r }); // they roll
    }, { wet: 0.08, t60: 0.25, top: 4600 }); }),
    // one marble into its hollow in a tray: a small click with a round end. Heard many times fast, so short, dark and dry
    'marble-tick': () => takes(4, (k) => { const r = random(350 + k), p = [1, 1.05, 0.96, 1.02][k]; return played(0.2, (x) => {
      knock(x, r, 0, MARBLE, { amp: 1, pitch: 0.95 * p, touch: 0.15, at: 1600, ms: 1.5 });
      knock(x, r, 0.001, BOX, { amp: 0.32, pitch: 1.7 * p, touch: 0.12, at: 1100, ms: 2.5, soft: 0.0015 });
    }, { top: 4000 }); }),
    // a tray is full: its wood claps shut, and a round pop with a chime over it. Only F, so it stays in key on every step of a row
    'tray-full': () => takes(2, (k) => { const r = random(360 + k); return played(0.5, (x) => {
      knock(x, r, 0, BOX, { amp: 0.75, pitch: 1.15, touch: 0.4, at: 1400, ms: 3.5 });
      knock(x, r, 0.03 + 0.003 * k, BOX, { amp: 0.4, pitch: 1.4, touch: 0.3, at: 1400, ms: 3 });
      strike(x, { t: 0.05, f: hz('F5'), modes: [[1, 0.8, 0.13], [2, 0.12, 0.06]], soft: 0.002 });
      chime(x, r, 0.052, 'F6', 0.5, 0.65);
    }, { wet: 0.1, t60: 0.3 }); }),
    // a wooden lid lets go and springs open: the catch, a hollow pop, and the lid against its hinge
    'box-open': () => takes(3, (k) => { const r = random(370 + k), p = [1, 1.06, 0.95][k]; return played(0.3, (x) => {
      contact(x, { t: 0, f: 1700 * p, amp: 0.45, ms: 2, rnd: r });
      air(x, { t: 0.004, from: 420 * p, to: 900 * p, bend: 0.035, q: 4, attack: 0.003, hold: 0.005, t60: 0.06, amp: 0.55, rnd: r });
      knock(x, r, 0.004, BOX, { amp: 0.9, pitch: 1.05 * p, touch: 0.3 });
      knock(x, r, 0.088, BOX, { amp: 0.42, pitch: 1.5 * p, touch: 0.3 });
      knock(x, r, 0.122, BOX, { amp: 0.14, pitch: 1.62 * p, touch: 0.2 });
    }, { top: 4500 }); }),
    // the belt is nearly full: the machine knocks twice, soft and low, the second a little lower
    'belt-warn': () => [played(0.45, (x) => { const r = random(380);
      for (const [t, a, p] of [[0, 0.85, 1.08], [0.17, 1, 0.96]]) {
        knock(x, r, t, LOG, { amp: a, pitch: 1.3 * p, touch: 0.25, at: 800, ms: 7, soft: 0.003 });
        knock(x, r, t + 0.002, BOX, { amp: 0.3 * a, pitch: 0.95 * p, touch: 0.1, soft: 0.003 });
      }
    }, { wet: 0.12, t60: 0.3, top: 2600 })],
    // the cat, tapped: a short "kch", more breath than noise, that dies away as it falls. A toy cat, not a real one
    hiss: () => takes(2, (k) => { const r = random(400 + k), p = 1 - 0.07 * k; return played(0.5, (x) => {
      contact(x, { t: 0.005, f: 1500 * p, amp: 0.5, ms: 7, rnd: r });
      air(x, { t: 0.01, from: 2500 * p, to: 1700 * p, bend: 0.34, q: 1.3, attack: 0.025, hold: 0.13, t60: 0.24, amp: 1, rnd: r });
      air(x, { t: 0.01, from: 1150 * p, to: 800 * p, bend: 0.34, q: 2.5, attack: 0.03, hold: 0.08, t60: 0.2, amp: 0.4, rnd: r }); // its throat
    }, { wet: 0.06, t60: 0.2, top: 4200 }); }),
    // stroked: soft beats close together, breathed out and in (a little higher and quieter)
    purr: () => takes(2, (k) => { const r = random(410 + k); return played(1.2, (x) => {
      for (const [from, to, f, a] of [[0, 0.56, 200, 1], [0.6, 1.08, 224, 0.7]]) for (let t = from; t < to; t += 0.04 + r() * 0.004) {
        const u = (t - from) / (to - from), amp = a * Math.sin(Math.PI * (0.08 + 0.88 * u)) * (0.85 + r() * 0.3), p = f * (1 + 0.03 * k) * (1 + 0.06 * Math.sin(Math.PI * u));
        for (const [ratio, level] of [[1, 1], [2.1, 0.55], [3.3, 0.22]]) bubble(x, { t, from: p * ratio * 1.12, to: p * ratio, bend: 0.012, attack: 0.004, t60: 0.045, amp: amp * level, round: 0 });
        contact(x, { t, f: 620, amp: 0.3 * amp, ms: 6, rnd: r });
      }
    }, { wet: 0.05, t60: 0.2, top: 2400 }); }),
    // the belt runs over: it stops with a thud, marbles fall off, hit the floor, and each jumps on, lower and faster
    'belt-over': () => [played(1.25, (x) => { const r = random(390);
      knock(x, r, 0, LOG, { amp: 1, pitch: 0.95, touch: 0.6, at: 800, ms: 10 });
      for (let j = 0; j < 11; j++) {
        let t = 0.05 + j * 0.045 + r() * 0.03, gap = 0.13 + r() * 0.06, a = (0.5 + r() * 0.4) * (1 - j / 18);
        const p = (0.95 - 0.025 * j) * (0.85 + r() * 0.3);
        for (let h = 0; h < 5 && t < 1.1; h++) {
          knock(x, r, t, MARBLE, { amp: a, pitch: p, touch: 0.2, at: 1600, ms: 2 });
          knock(x, r, t, BOX, { amp: 0.45 * a, pitch: 0.9 + r() * 0.3, touch: 0.2, at: 1000, ms: 4 }); // the floor
          t += gap; gap *= 0.66; a *= 0.55;
        }
      }
    }, { wet: 0.1, t60: 0.3, top: 4400 })],
    // ---- the win screen ----
    star: (r) => [played(0.6, (x) => { block(x, r, 0, 'F5', 0.6, 0.8); chime(x, r, 0, 'F6', 0.8, 1); chime(x, r, 0.0375, 'C7', 0.25, 0.7); }, { wet: 0.16 })],
    stamp: () => takes(3, (k) => {
      const p = [1, 1.05, 0.95][k], own = random(50 + k);
      return played(0.6, (x) => {
        drop(x, 0, 250 * p, 64 * p, { bend: 0.075, attack: 0.002, hold: 0.045, t60: 0.4, round: 0.5 }); // the weight
        contact(x, { t: 0, f: 300 * p, amp: 1, ms: 20, q: 0.7, rnd: own }); // the desk
        knock(x, own, 0.001, BOX, { amp: 0.75, pitch: 0.66 * p, touch: 0.6, at: 1300, ms: 7 }); // the wood
        knock(x, own, 0.085, BOX, { amp: 0.16, pitch: 0.8 * p, touch: 0.2 }); // everything on it jumps
      }, { drive: 2, wet: 0.07 });
    }),
    // a level's end, about a second: up to the high F over a low one; and slowly down again, not sad, only over
    win: (r) => [played(1.5, (x) => {
      [['C5', 0], ['F5', 0.1], ['A5', 0.2], ['C6', 0.3], ['A5', 0.4]].forEach(([n, t], k) => block(x, r, t, n, 0.7 + 0.04 * k, 1.2));
      for (const [n, a] of [['F4', 0.7], ['C5', 0.45], ['A5', 0.6], ['F6', 1]]) block(x, r, 0.5, n, a, 3);
      chime(x, r, 0.5, 'F6', 0.6, 2); chime(x, r, 0.6, 'A6', 0.25, 1.4); chime(x, r, 0.7, 'C7', 0.22, 1.4);
    }, { wet: 0.2, t60: 0.5 })],
    lose: (r) => [played(1.6, (x) => {
      [['C6', 0], ['A5', 0.13], ['F5', 0.27], ['D5', 0.42]].forEach(([n, t], k) => block(x, r, t, n, 0.85 - 0.05 * k, 1.3));
      block(x, r, 0.6, 'C5', 0.9, 2.6); block(x, r, 0.6, 'F4', 0.6, 2.6);
    }, { wet: 0.16, t60: 0.5 })],
  };
  return Object.fromEntries(Object.entries(all).map(([id, make]) => [id, make(from(START[id] ?? 0))]));
}

/** Every sound: id -> its takes. */
export const made = () => ({ ...menus(), ...games() });

/** The interface: id -> its takes. */
function menus() {
  const r = random(11);
  return {
    // a raised button: down, and softly back up
    tap: takes(3, (k) => blocks(r, 0.2, [[0, 'F5', 1, 0.5 + 0.08 * k], [0.05 + 0.004 * k, 'C6', 0.2, 0.3]])),
    choose: takes(3, (k) => blocks(r, 0.22, [[0, 'C6', 1, 0.75 + 0.1 * k]])),
    on: [blocks(r, 0.32, [[0, 'C5', 0.7, 0.7], [0.075, 'F5', 1, 1.1]])],
    off: [blocks(r, 0.32, [[0, 'F5', 0.85, 0.7], [0.075, 'C5', 0.9, 0.9]])],
    open: [blocks(r, 0.42, [[0, 'F5', 0.55, 0.8], [0.05, 'A5', 0.75, 0.9], [0.1, 'C6', 1, 1.4]], 0.1)],
    close: [blocks(r, 0.42, [[0, 'C6', 0.8, 0.7], [0.05, 'A5', 0.8, 0.8], [0.1, 'F5', 0.95, 1]], 0.06)],
    slide: takes(3, (k) => blocks(r, 0.2, [[0, 'A5', 1, 0.6 + 0.05 * k]])),
    // up the chord to the high F, which rings on over it
    found: [blocks(r, 1.2, [
      [0, 'C5', 0.6, 1], [0.075, 'F5', 0.7, 1], [0.15, 'A5', 0.8, 1.1], [0.225, 'C6', 0.85, 1.3],
      [0.375, 'F6', 1, 2.6], [0.375, 'A5', 0.6, 2.4], [0.375, 'C6', 0.5, 2.4], [0.45, 'F6', 0.4, 2], [0.525, 'F6', 0.28, 2],
    ], 0.18)],
  };
}

const FF = process.env.FFMPEG ?? 'ffmpeg', run = promisify(execFile);
const TARGET = -18; // dB, K-weighted loudest 100 ms

/** Writes them all into a folder. */
export async function writeMade(out) {
  mkdirSync(out, { recursive: true });
  const jobs = Object.entries(made()).flatMap(([id, list]) => list.map((x, k) => [list.length > 1 ? `${id}-${k + 1}` : id, x]));
  return Promise.all(jobs.map(async ([name, x]) => {
    const src = `${out}/${name}.wav`, dst = `${out}/${name}.mp3`;
    writeFileSync(src, wav(x));
    let gain = TARGET - analyze(src).kLoud;
    for (let pass = 0; pass < 4; pass++) {
      await run(FF, ['-v', 'error', '-y', '-i', src, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.891:attack=1:release=20:level=false`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', dst]);
      const miss = TARGET - analyze(dst).kLoud;
      if (Math.abs(miss) < 0.3) break;
      gain += miss;
    }
    rmSync(src);
    const a = analyze(dst);
    return { name, audible: a.audible, peak: a.peakDb, loud: a.kLoud, centroid: a.centroid };
  }));
}

if (process.argv[1].endsWith('made.mjs')) console.table(await writeMade(process.argv[2]));
