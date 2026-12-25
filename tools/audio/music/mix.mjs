// Mixes rendered parts (render.mjs) into the app's files: each part to its level in the score, the whole to -20 LUFS, a clean
// loop, MP3. Prints what to look at; writes each part's gain into the score, so it also plays right at strudel.cc.
// node tools/audio/music/mix.mjs [track …]   (needs ffmpeg on the PATH)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BEFORE, OUT } from './render.mjs';
import { readScore } from './score.mjs';
import { chosen, TRACKS } from './tracks.mjs';

const SR = 44100, TO = fileURLToPath(new URL('../../../web/public/audio/music/', import.meta.url));
const db = (x) => 10 ** (x / 20);
const ffmpeg = (args, input) => new Promise((ok, no) => {
  const p = spawn(process.env.FFMPEG ?? 'ffmpeg', args), out = [];
  let err = '';
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => { err += d; }); p.stdin.on('error', () => {}); p.on('error', no);
  p.on('close', (c) => (c ? no(new Error(err)) : ok({ err, out: Buffer.concat(out) })));
  p.stdin.end(input);
});
const RAW = ['-f', 'f32le', '-ar', String(SR), '-ac', '2'];
/** Loudness (LUFS), its range and the peak (dB) of two channels. */
async function measure([l, r]) {
  const v = new Float32Array(2 * l.length);
  for (let i = 0; i < l.length; i++) { v[2 * i] = l[i]; v[2 * i + 1] = r[i]; }
  const { err } = await ffmpeg(['-hide_banner', '-nostats', ...RAW, '-i', '-', '-af', 'ebur128=peak=sample:framelog=quiet', '-f', 'null', '-'], Buffer.from(v.buffer));
  const at = (re) => Number(err.slice(err.lastIndexOf('Summary')).match(re)?.[1] ?? -99);
  return { loud: at(/I:\s+(-?[\d.]+)/), range: at(/LRA:\s+([\d.]+)/), peak: at(/Peak:\s+(-?[\d.]+)/), v };
}

async function mix(track) {
  const s = readScore(track), N = Math.round((s.bars / s.cps) * SR), pre = Math.round((BEFORE / s.cps) * SR);
  const missing = s.parts.filter((p) => !existsSync(`${OUT}stems/${track}.${p}.wav`));
  if (missing.length) throw new Error(`${track}: not rendered yet: ${missing.join(', ')}`);
  const sum = [new Float32Array(N), new Float32Array(N)], gains = {}, notes = [];
  await Promise.all(s.parts.map(async (p) => {
    const { out } = await ffmpeg(['-v', 'error', '-i', `${OUT}stems/${track}.${p}.wav`, ...RAW, '-']);
    const a = new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.length));
    if (a.length / 2 < pre + N - 10) notes.push(`${p} is cut short`);
    const X = Math.round(0.03 * SR), x = [0, 1].map((c) => {
      const y = new Float32Array(N);
      for (let i = 0; i < N; i++) y[i] = a[2 * (pre + i) + c] || 0;
      for (let i = 0; i < X; i++) { const k = (i + 1) / (X + 1); y[N - X + i] = (1 - k) * y[N - X + i] + k * a[2 * (pre - X + i) + c]; } // into what stands before the beginning
      return y;
    });
    const m = await measure(x);
    if (m.peak > -0.1) notes.push(`${p} is clipped: lower its postgain`);
    if (m.loud < -60) notes.push(`${p} is silent`);
    const g = gains[p] = db(s.levels[p] - m.loud);
    for (const c of [0, 1]) for (let i = 0; i < N; i++) sum[c][i] += g * x[c][i];
  }));
  const m = await measure(sum), up = Math.min(-20 - m.loud, -1.5 - m.peak);
  for (let i = 0; i < m.v.length; i++) m.v[i] *= db(up);
  mkdirSync(TO, { recursive: true });
  await ffmpeg(['-v', 'error', '-y', ...RAW, '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', `${TO}${track}.mp3`], Buffer.from(m.v.buffer));
  writeFileSync(`${OUT}${track}.gains.json`, JSON.stringify(gains));
  const w = Math.round((8 / s.cps) * SR), sections = Array.from({ length: s.bars / 8 }, (_, k) => {
    let e = 0;
    for (let i = k * w; i < Math.min(N, (k + 1) * w); i++) e += m.v[2 * i] ** 2 + m.v[2 * i + 1] ** 2;
    return Math.round(10 * Math.log10(e / w / 2));
  });
  console.log(`${track}: ${(m.loud + up).toFixed(1)} LUFS, range ${m.range}, peak ${(m.peak + up).toFixed(1)} dB, step at the seam ${Math.abs(m.v[0] - m.v[2 * N - 2]).toFixed(4)}\n  sections (dB): ${sections.join(' ')}${notes.map((n) => `\n  ! ${n}`).join('')}`);
  if (notes.length) process.exitCode = 1;
}

/** The gains into a score's last lines, once every track of it was mixed here. */
function intoScore(name) {
  const tracks = Object.keys(TRACKS).filter((t) => TRACKS[t][0] === name).sort((a, b) => TRACKS[a][1] - TRACKS[b][1]);
  if (!tracks.every((t) => existsSync(`${OUT}${t}.gains.json`))) return;
  const rows = tracks.map((t) => `{ ${Object.entries(JSON.parse(readFileSync(`${OUT}${t}.gains.json`, 'utf8'))).sort().map(([k, v]) => `${k}: ${v.toFixed(2)}`).join(', ')} }`);
  const f = new URL(`./scores/${name}.js`, import.meta.url), text = readFileSync(f, 'utf8').replace(/\r?\n\/\/ how loud each part is[\s\S]*$/, '').trimEnd();
  writeFileSync(f, `${text}\n// how loud each part is, which follows from the levels above (LUFS); written by mix.mjs\nconst mix = ${rows.length > 1 ? `[\n  ${rows.join(',\n  ')},\n][MODE]` : rows[0]}\nstack(...Object.entries(stems).map(([name, x], i) => x.mul(postgain(mix[name])).orbit(i + 1))).cps(CPS)\n`);
}

const todo = chosen(process.argv.slice(2)), queue = [...todo];
await Promise.all([1, 2, 3].map(async () => { for (let t; (t = queue.shift());) await mix(t); })); // three at a time: each takes about 1 GB
for (const name of new Set(todo.map((t) => TRACKS[t][0]))) intoScore(name);
