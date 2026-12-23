// node tools/audio/drafts/render.mjs <out folder>: every draft set as MP3, levelled like the app's own effects.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { promisify } from 'node:util';
import { wav } from '../synth.mjs';
import { analyze } from '../analyze.mjs';
import { SETS } from './menu-sets.mjs';
const run = promisify(execFile), FF = process.env.FFMPEG ?? 'ffmpeg', out = process.argv[2];
const TARGET = -18;
const rows = await Promise.all(Object.entries(SETS).flatMap(([set, sounds]) => {
  mkdirSync(`${out}/${set}`, { recursive: true });
  return Object.entries(sounds).flatMap(([id, list]) => list.map(async (x, k) => {
    const name = `${out}/${set}/${id}${list.length > 1 ? `-${k + 1}` : ''}`;
    writeFileSync(`${name}.wav`, wav(x));
    let gain = TARGET - analyze(`${name}.wav`).kLoud;
    for (let pass = 0; pass < 4; pass++) {
      await run(FF, ['-v', 'error', '-y', '-i', `${name}.wav`, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.891:attack=1:release=20:level=false`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', `${name}.mp3`]);
      const miss = TARGET - analyze(`${name}.mp3`).kLoud;
      if (Math.abs(miss) < 0.3) break;
      gain += miss;
    }
    rmSync(`${name}.wav`);
    const a = analyze(`${name}.mp3`);
    return { file: a.file, audible: a.audible, decay: a.decay, peak: a.peakDb, k: a.kLoud, centroid: a.centroid, low: a.low, high: a.high };
  }));
}));
console.table(rows);
