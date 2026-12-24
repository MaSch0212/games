// Builds the app's audio: the effects, made in code (made.mjs), and the music from the downloaded tracks, levelled to
// integrated LUFS and encoded as MP3 (plays in every browser).
// node tools/audio/build.mjs <download dir> web/public/audio   (see docs/audio.md: the tracks chosen and why)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { writeMade } from './made.mjs';
const FF = process.env.FFMPEG ?? 'ffmpeg'; // ffmpeg on the PATH, or its path in FFMPEG
const [dl, out] = process.argv.slice(2);
const M = `${dl}/music`;

const MUSIC = {
  menu: `${M}/cozy_puzzle_stage_select_bpm100.ogg`,
  crates: `${M}/cozy_puzzle_in-game_2_bpm90.ogg`,
  bubbles: `${M}/cozy_puzzle_in-game_1_bpm118.ogg`,
};

const ff = (...a) => execFileSync(FF, ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 });

for (const d of [`${out}/sfx`, `${out}/music`]) rmSync(d, { recursive: true, force: true }); // LICENSE.txt stays
mkdirSync(`${out}/sfx`, { recursive: true });
mkdirSync(`${out}/music`, { recursive: true });
const report = [];
console.table(await writeMade(`${out}/sfx`));
/** Integrated loudness (LUFS) and true peak (dBTP) of a file. */
function lufs(src) {
  const r = spawnSync(FF, ['-hide_banner', '-nostats', '-i', src, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const j = JSON.parse(r.stderr.slice(r.stderr.lastIndexOf('{'), r.stderr.lastIndexOf('}') + 1));
  return { i: Number(j.input_i), tp: Number(j.input_tp) };
}
// music at -20 LUFS (under the effects): linear gain only, so the dynamics and the loops stay as they are
const LONG = Object.entries(MUSIC).map(([k, v]) => [k, v, -20]);
for (const [id, src, target] of LONG) {
  const m = lufs(src);
  const gain = Math.min(target - m.i, -1.5 - m.tp);
  const dst = `${out}/music/${id}.mp3`;
  ff('-i', src, '-af', `volume=${gain.toFixed(2)}dB`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', dst);
  const after = lufs(dst);
  report.push({ name: 'music/' + id, src: src.split('/').pop(), gain: +gain.toFixed(1), kBefore: m.i, kAfter: after.i, peak: after.tp, bytes: statSync(dst).size });
}
console.table(report);
