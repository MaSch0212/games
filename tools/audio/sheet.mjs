// node sheet.mjs out.png <files...>: the files one after another with 0.25 s gaps, as one spectrogram (log frequency)
// so their timbre and envelope can be compared side by side (see docs/audio.md). Prints the start time of each.
import { execFileSync } from 'node:child_process';
const FF = process.env.FFMPEG ?? 'ffmpeg'; // ffmpeg on the PATH, or its path in FFMPEG
const [out, ...files] = process.argv.slice(2);
const inputs = files.flatMap((f) => ['-i', f]);
const parts = files.map((_, i) => `[${i}:a]aformat=sample_rates=44100:channel_layouts=mono,apad=pad_dur=0.25[a${i}]`).join(';');
const concat = files.map((_, i) => `[a${i}]`).join('') + `concat=n=${files.length}:v=0:a=1`;
const graph = `${parts};${concat},showspectrumpic=s=1600x400:fscale=log:legend=1:color=intensity[v]`;
try {
  execFileSync(FF, ['-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[v]', '-frames:v', '1', out]);
} catch (e) { console.error(String(e.stderr)); process.exit(1); }
let t = 0;
for (const f of files) {
  const d = Number(execFileSync(FF.replace(/ffmpeg(\.exe)?$/, 'ffprobe$1'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
  console.log(t.toFixed(2).padStart(6), f.split(/[\\/]/).pop());
  t += d + 0.25;
}
console.log('total', t.toFixed(2));
