// Builds the app's audio from the downloaded packs: trims silence, levels every effect to the same perceived loudness
// (K-weighted, loudest 100 ms), music and jingles to integrated LUFS, and encodes MP3 (plays in every browser).
// node tools/audio/build.mjs <download dir> web/public/audio   (see docs/audio.md: the packs, the sounds chosen and why)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { analyze } from './analyze.mjs';
const FF = process.env.FFMPEG ?? 'ffmpeg'; // ffmpeg on the PATH, or its path in FFMPEG
const [dl, out] = process.argv.slice(2);
const I = `${dl}/interface-sounds/Audio`, P = `${dl}/impact-sounds/Audio`, M = `${dl}/music`, J = `${dl}/music-jingles/Audio/Pizzicato jingles`;
const range = (base, ks) => ks.map((k) => `${base}${String(k).padStart(3, '0')}.ogg`);

/** id -> source files (several: variants, picked at random so a repeated sound never sounds mechanical) */
export const SFX = {
  // interface
  tap: [`${I}/glass_006.ogg`],
  toggle: [`${I}/toggle_001.ogg`],
  open: [`${I}/maximize_009.ogg`],
  close: [`${I}/minimize_009.ogg`],
  found: [`${I}/confirmation_002.ogg`],
  // shared by both games
  undo: [`${I}/minimize_007.ogg`],
  restart: [`${I}/minimize_006.ogg`],
  fall: [`${I}/minimize_008.ogg`],
  // Sokoban
  step: range(`${P}/impactGeneric_light_`, [0, 1, 2, 3, 4]),
  push: range(`${P}/impactWood_light_`, [0, 1, 2, 3, 4]),
  bump: range(`${P}/impactSoft_medium_`, [0, 1, 2]),
  target: [`${I}/glass_001.ogg`],
  pickup: [`${I}/pluck_001.ogg`],
  click: [`${I}/toggle_002.ogg`],
  teleport: [`${I}/maximize_006.ogg`],
  zap: [`${I}/error_004.ogg`],
  stuck: [`${I}/question_004.ogg`],
  tip: [`${I}/maximize_007.ogg`],
  // Bubbles
  shoot: [`${I}/drop_004.ogg`],
  bounce: [`${I}/glass_005.ogg`],
  land: [`${I}/bong_001.ogg`],
  pop: [`${I}/drop_002.ogg`, `${I}/drop_003.ogg`],
  blast: range(`${P}/impactSoft_heavy_`, [0, 1, 2]),
  swap: [`${I}/pluck_002.ogg`],
  // the win screen: a sparkle for each star, a stamp for each badge (with target's ding on top, in the code)
  star: [`${I}/select_004.ogg`],
  stamp: range(`${P}/impactWood_heavy_`, [0, 1, 2]),
  // a level's end: a pizzicato scale up and the same scale down (about 1 s each)
  win: [`${J}/jingles_PIZZI02.ogg`],
  lose: [`${J}/jingles_PIZZI01.ogg`],
  // bonus (a bubble left at a win) plays pickup's file, higher each time
};
const MUSIC = {
  menu: `${M}/cozy_puzzle_stage_select_bpm100.ogg`,
  sokoban: `${M}/cozy_puzzle_in-game_2_bpm90.ogg`,
  bubbles: `${M}/cozy_puzzle_in-game_1_bpm118.ogg`,
};

const SFX_TARGET = -18; // dB, K-weighted loudest 100 ms
const CEILING = -1; // dBFS sample peak
const ff = (...a) => execFileSync(FF, ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 });

for (const d of [`${out}/sfx`, `${out}/music`]) rmSync(d, { recursive: true, force: true }); // LICENSE.txt stays
mkdirSync(`${out}/sfx`, { recursive: true });
mkdirSync(`${out}/music`, { recursive: true });
const report = [];
for (const [id, files] of Object.entries(SFX)) {
  files.forEach((src, k) => {
    const a = analyze(src);
    const name = files.length > 1 ? `${id}-${k + 1}` : id;
    const dst = `${out}/sfx/${name}.mp3`, wav = `${out}/sfx/${name}.wav`;
    // trim silence at both ends (-50 dB), a 2 ms fade-in and 10 ms fade-out against clicks; measured after that
    ff('-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.01,areverse,afade=t=in:d=0.002,apad=pad_dur=0.03,apad=whole_dur=0.2', '-ac', '1', '-ar', '44100', '-c:a', 'pcm_f32le', wav);
    // level to the target; where that would clip, a fast limiter holds the peaks (clicky sounds with a high crest
    // factor would otherwise stay quieter than the rest). Up to three passes: the limiter takes a little off.
    let gain = SFX_TARGET - analyze(wav).kLoud;
    for (let pass = 0; pass < 3; pass++) {
      ff('-i', wav, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=${10 ** (CEILING / 20)}:attack=1:release=20:level=false`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', dst);
      const miss = SFX_TARGET - analyze(dst).kLoud;
      if (Math.abs(miss) < 0.4) break;
      gain += miss;
    }
    rmSync(wav);
    const b = analyze(dst);
    report.push({ name, src: src.split('/').pop(), gain: +gain.toFixed(1), kBefore: a.kLoud, kAfter: b.kLoud, peak: b.peakDb, dur: b.dur, bytes: statSync(dst).size });
  });
}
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
