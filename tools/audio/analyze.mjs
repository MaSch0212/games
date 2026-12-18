// node tools/audio/analyze.mjs <files...>: one line per file: length, audible length, attack, decay, sample peak, the
// loudest 100 ms as RMS and K-weighted (kLoud: perceived loudness), spectral centroid, energy share below 300 Hz / above 4 kHz
import { execFileSync } from 'node:child_process';
const FF = process.env.FFMPEG ?? 'ffmpeg'; // ffmpeg on the PATH, or its path in FFMPEG
const SR = 22050;

function pcm(file, k = false) {
  const buf = execFileSync(FF, ['-v', 'error', '-i', file, ...(k ? ['-af', 'highpass=f=60:p=2,treble=g=4:f=1500'] : []), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);

function fftMag(frame) { // naive-ish radix-2 FFT, frame length power of 2
  const n = frame.length, re = Float64Array.from(frame), im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      const ur = re[i + k], ui = im[i + k];
      const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
    }
  }
  const m = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) m[i] = Math.hypot(re[i], im[i]);
  return m;
}

export function analyze(file) {
  const x = pcm(file);
  const dur = x.length / SR;
  let peak = 0, peakAt = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > peak) { peak = a; peakAt = i; } }
  // envelope: 10 ms RMS windows
  const w = Math.round(SR * 0.01), env = [];
  for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += x[i + k] ** 2; env.push(Math.sqrt(s / w)); }
  const emax = Math.max(...env), emaxAt = env.indexOf(emax);
  const start = env.findIndex((e) => e > emax * 0.03); // -30 dB onset
  const attack = (emaxAt - start) * 0.01;
  let end = env.length - 1; while (end > emaxAt && env[end] < emax * 0.03) end--;
  const decay = (end - emaxAt) * 0.01;
  const audible = (end - start + 1) * 0.01;
  // "loudness": RMS over the loudest 100 ms (momentary-like), in dBFS
  let best = 0;
  for (let i = 0; i + 10 <= env.length; i++) { let s = 0; for (let k = 0; k < 10; k++) s += env[i + k] ** 2; best = Math.max(best, Math.sqrt(s / 10)); }
  if (env.length < 10) best = emax;
  // spectrum over the audible part, energy-weighted
  const N = 1024, spec = new Float64Array(N / 2);
  for (let i = start * w; i + N <= Math.min(x.length, (end + 1) * w + N); i += N / 2) {
    const fr = new Float64Array(N); for (let k = 0; k < N; k++) fr[k] = x[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / N));
    const m = fftMag(fr); for (let k = 0; k < N / 2; k++) spec[k] += m[k] ** 2;
  }
  let tot = 0, cen = 0, low = 0, high = 0;
  for (let k = 1; k < N / 2; k++) { const f = k * SR / N; tot += spec[k]; cen += f * spec[k]; if (f < 300) low += spec[k]; if (f > 4000) high += spec[k]; }
  // perceived loudness: the same 100 ms maximum after an approximate K-weighting (EBU R128's pre-filter)
  const kx = pcm(file, true); let kb = 0; const n100 = Math.round(SR * 0.1);
  { let acc = 0; for (let i = 0; i < kx.length; i++) { acc += kx[i] ** 2; if (i >= n100) acc -= kx[i - n100] ** 2; kb = Math.max(kb, Math.sqrt(Math.max(acc, 0) / Math.min(n100, i + 1 < n100 ? n100 : n100))); } }
  return { kLoud: +db(kb).toFixed(1), file: file.split(/[\\/]/).slice(-2).join('/'), dur: +dur.toFixed(2), audible: +audible.toFixed(2), attack: +attack.toFixed(2), decay: +decay.toFixed(2), peakDb: +db(peak).toFixed(1), loudDb: +db(best).toFixed(1), centroid: Math.round(cen / tot), low: +(low / tot).toFixed(2), high: +(high / tot).toFixed(2) };
}

if (process.argv[1].endsWith('analyze.mjs')) {
  const rows = process.argv.slice(2).map(analyze);
  const cols = ['file', 'dur', 'audible', 'attack', 'decay', 'peakDb', 'loudDb', 'kLoud', 'centroid', 'low', 'high'];
  console.log(cols.join('\t'));
  for (const r of rows) console.log(cols.map((c) => r[c]).join('\t'));
}
