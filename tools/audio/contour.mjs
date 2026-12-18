// node tools/audio/contour.mjs <files...>: the strongest pitch (150-1200 Hz) every 100 ms, to see whether a jingle rises or
// falls (docs/audio.md). Needs ffmpeg on the PATH or its path in FFMPEG.
import { execFileSync } from 'node:child_process';
const SR = 16000, N = 2048;
for (const f of process.argv.slice(2)) {
  const b = execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']);
  const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const out = [];
  for (let i = 0; i + N < x.length; i += 1600) {
    let e = 0; for (let k = 0; k < N; k++) e += x[i + k] ** 2;
    if (e / N < 1e-4) continue;
    let best = 0, bf = 0;
    for (let f0 = 150; f0 < 1200; f0 *= 1.0293) { // quarter-tone steps, Goertzel
      const w = 2 * Math.PI * f0 / SR; let s1 = 0, s2 = 0;
      for (let k = 0; k < N; k++) { const s = x[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / N)) + 2 * Math.cos(w) * s1 - s2; s2 = s1; s1 = s; }
      const p = s1 * s1 + s2 * s2 - 2 * Math.cos(w) * s1 * s2; if (p > best) { best = p; bf = f0; }
    }
    out.push(Math.round(bf));
  }
  console.log(f.split('/').pop().padEnd(22), (x.length / SR).toFixed(2) + 's', out.join(' '));
}
