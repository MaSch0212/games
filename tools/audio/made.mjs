// The effects the app makes itself, from scratch (synth.mjs: nothing recorded, nothing downloaded).
// node tools/audio/made.mjs web/public/audio/sfx   writes them as MP3, levelled like every other effect (docs/audio.md).
//
// The app is a toy box: wooden blocks and a small xylophone for the interface and Crates, soft drops for Bubbles, chimes
// for what is earned. What has a note is in F major, the key of the menu music (shared/audio.ts moves it to the key of
// the music that plays); what has none (steps, knocks, pops) varies its pitch instead. A run's notes stand 0.05 or 0.075 s apart: 0.075 s is a
// 32nd of the menu music (100 BPM). What is heard all the time has three takes, so it never repeats exactly.
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { analyze } from './analyze.mjs';
import { bubble, contact, finish, hz, random, room, sound, strike, wav } from './synth.mjs';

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
const played = (seconds, f, { wet = 0, t60 = 0.3, ...o } = {}) => { let x = sound(seconds); f(x); if (wet) x = room(x, { wet, t60 }); return finish(x, o); };
const drop = (out, t, from, to, o = {}) => bubble(out, { t, from: typeof from === 'string' ? hz(from) : from, to: typeof to === 'string' ? hz(to) : to, ...o });

/**
 * Where each sound starts in one long row of random numbers. A sound that is changed leaves all others as they are, to the
 * byte; a new one takes a start of its own (any number not here).
 */
const START = { undo: 0, restart: 1588, tip: 6628, stuck: 7952, step: 10610, push: 18595, bump: 75645, target: 82806, pickup: 85332, click: 86656, zap: 91308, bounce: 94759, land: 94759, pop: 94759, blast: 96028, swap: 116704, bonus: 116704, star: 117366, win: 125076, lose: 134208 };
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
    fall: () => [played(0.55, (x) => {
      drop(x, 0, 400, 105, { bend: 0.27, attack: 0.012, hold: 0.12, t60: 0.3, round: 0.3 });
      drop(x, 0.27, 150, 80, { bend: 0.05, attack: 0.003, t60: 0.16, amp: 0.55, round: 0.35 });
      knock(x, random(42), 0.27, BOX, { amp: 0.3, pitch: 0.55, touch: 0.15, at: 700 });
    }, { wet: 0.08 })],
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
    // drawn away: a low tone that climbs in pulses, each quicker than the last, and is gone with a small "plup"
    teleport: () => [played(0.75, (x) => {
      let t = 0;
      for (let k = 0; k < 7; k++) {
        const gap = 0.066 - k * 0.0052, from = 235 * 1.17 ** k;
        drop(x, t, from * 0.94, from * 1.2, { bend: gap * 1.1, attack: gap * 0.3, hold: gap * 0.22, t60: gap * 1.15, amp: 0.75 + 0.05 * k - (k > 4 ? 0.12 * (k - 4) : 0), round: 0.22 });
        t += gap;
      }
      drop(x, t + 0.02, 480, 1050, { bend: 0.03, attack: 0.002, t60: 0.1, amp: 0.5 });
    }, { wet: 0.2, t60: 0.45 })],
    zap: (r) => [played(0.26, (x) => { drop(x, 0, 1900, 520, { bend: 0.085, attack: 0.002, hold: 0.03, t60: 0.1, round: 0.3, wobble: [58, 0.07] }); knock(x, r, 0.07, BOX, { amp: 0.4, pitch: 0.95, touch: 0.2 }); })],
    // ---- Bubbles: soft drops ----
    // a toy cannon: a round thump, the hollow barrel, a puff of air, and the bubble on its way
    shoot: () => [played(0.36, (x) => {
      drop(x, 0, 235, 82, { bend: 0.06, attack: 0.003, hold: 0.015, t60: 0.2, round: 0.4 });
      strike(x, { f: 1, modes: [[292, 0.75, 0.11], [545, 0.38, 0.07]], soft: 0.003 });
      contact(x, { t: 0, f: 380, amp: 0.75, ms: 20, q: 0.8, rnd: random(43) });
      drop(x, 0.03, 340, 760, { bend: 0.08, attack: 0.02, t60: 0.1, amp: 0.2 });
    }, { drive: 1.2, top: 3500 })],
    bounce: (r) => [played(0.2, (x) => drop(x, 0, 860, 1240, { bend: 0.018, attack: 0.0015, t60: 0.065, round: 0.15 }))],
    land: (r) => [played(0.22, (x) => { drop(x, 0, 330, 470, { bend: 0.03, attack: 0.003, t60: 0.13, round: 0.25 }); drop(x, 0.045, 470, 400, { bend: 0.03, t60: 0.09, amp: 0.35 }); })],
    // a skin that snaps, and the air that rushes out
    pop: (r) => takes(3, (k) => played(0.2, (x) => { const p = [1, 1.09, 0.93][k]; contact(x, { t: 0, f: 2500 * p, amp: 0.35, ms: 1.6, rnd: r }); drop(x, 0.001, 560 * p, 1330 * p, { bend: 0.026, attack: 0.001, t60: 0.075, round: 0.2 }); })),
    blast: (r) => takes(3, (k) => played(0.6, (x) => {
      const p = [1, 1.08, 0.92][k];
      drop(x, 0, 190 * p, 62 * p, { bend: 0.16, attack: 0.003, hold: 0.03, t60: 0.36, round: 0.45 });
      contact(x, { t: 0, f: 330 * p, amp: 1.1, ms: 26, q: 0.7, rnd: r });
      for (let j = 0; j < 4; j++) drop(x, 0.07 + j * 0.045 + r() * 0.02, 420 + r() * 300, 800 + r() * 500, { bend: 0.025, t60: 0.06, amp: 0.2 - j * 0.03 }); // drops flying off
    }, { wet: 0.1, t60: 0.4, drive: 1.4 })),
    swap: (r) => [played(0.26, (x) => { drop(x, 0, 'F5', 'C5', { bend: 0.045, t60: 0.09, amp: 0.8 }); drop(x, 0.06, 'C5', 'A5', { bend: 0.04, t60: 0.13 }); })],
    bonus: (r) => [played(0.3, (x) => { drop(x, 0, 'C5', 'F5', { bend: 0.025, t60: 0.16 }); chime(x, r, 0.012, 'F6', 0.28, 0.5); })],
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
