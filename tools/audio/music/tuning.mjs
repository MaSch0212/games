// Is a recorded instrument in tune, and at the pitch it is asked for? Some sound an octave off, some are simply out.
// node tools/audio/music/tuning.mjs vibraphone_soft folkharp …   (names of the VCSL library, see SKILL.md)
import { execFileSync } from 'node:child_process';
import { OUT, render } from './render.mjs';
const NOTES = [48, 50, 51, 53, 55, 56, 58, 60, 61, 63, 65, 67, 68, 70, 72, 74], SR = 44100, names = process.argv.slice(2);
const src = (n) => `samples('https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json')\nnote("<${NOTES.join(' ')}>").s("${n}").clip(.6).release(.05)`; // apart, or they ring into each other
const errors = await render(names.map((n) => ({ name: `tuning.${n}`, src: src(n), cps: 1, bars: NOTES.length })));
for (const e of errors) console.error(`! ${e}`);
for (const n of errors.length ? [] : names) {
  const b = execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-i', `${OUT}stems/tuning.${n}.wav`, '-ac', '1', '-f', 'f32le', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), L = SR / 2;
  const strength = (from, note) => { // Goertzel, with a Hann window
    const c = 2 * Math.cos((2 * Math.PI * 440 * 2 ** ((note - 69) / 12)) / SR);
    let a = 0, z = 0;
    for (let k = 0; k < L; k++) { const v = (x[from + k] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / L)) + c * a - z; z = a; a = v; }
    return a * a + z * z - c * a * z;
  };
  const off = NOTES.map((m, i) => {
    const from = Math.round((i + 0.05) * SR);
    let best = 0, most = -1;
    for (let o = -13; o <= 13; o += 0.1) { const e = strength(from, m + o); if (e > most) { most = e; best = o; } }
    for (let o = best - 0.1, at = best; o <= at + 0.1; o += 0.01) { const e = strength(from, m + o); if (e > most) { most = e; best = o; } }
    return best;
  });
  console.log(`${n}: semitones off, from C3 to D5: ${off.map((o) => o.toFixed(2)).join(' ')}`);
}
process.exit(errors.length ? 1 : 0);
