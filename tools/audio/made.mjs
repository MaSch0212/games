// The effects the app makes itself, from scratch (synth.mjs: nothing recorded, nothing downloaded).
// node tools/audio/made.mjs web/public/audio/sfx   writes them as MP3, levelled like every other effect (docs/audio.md).
//
// The interface is a toy box: wooden blocks and a small xylophone. Everything is in F major, the key of the menu music
// (shared/audio.ts moves it to the key of the music that plays). A run's notes stand 0.05 or 0.075 s apart: 0.075 s is a
// 32nd of the menu music (100 BPM). What is heard all the time has three takes, so it never repeats exactly.
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { analyze } from './analyze.mjs';
import { contact, finish, hz, random, room, sound, strike, wav } from './synth.mjs';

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

/** id -> its takes. */
export function made() {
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
const TARGET = -18; // dB, K-weighted loudest 100 ms: as build.mjs levels the effects from the packs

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
