// Cuts a seamless loop out of a song (e.g. a generated track): a whole number of bars from its steady middle, cut where
// the music before and after the seam sounds alike, the seam blended with a short crossfade from the song's own audio.
//
// node tools/audio/loop.mjs <song> [out.wav] [options]
//   --bpm N            the tempo, if the detected one is wrong (half or double)
//   --beats-per-bar N  4 (default) or 3
//   --min S --max S    the loop's length in seconds (default 40 to 240)
//   --fade S           the crossfade at the seam in seconds (default 0.25; longer carries more of a reverb tail)
//   --any-phase        let the loop start on any beat, not only on (what looks like) the first beat of a bar
//   --top N            how many candidates to list (default 8)
//   --pick N           write candidate N of that list instead of the best one
//
// Writes <out>.wav (default: <song>.loop.wav next to the song) and <out>.seam.wav: the loop's last 8 s and its first
// 8 s, to hear the seam without waiting for it. The song can be any format ffmpeg reads (MP3 too: the
// cut points lie inside the song, so the silence an MP3 adds at its ends does not matter). See docs/audio.md, "Making a song loop".
import { execFileSync } from 'node:child_process';
import { basename, dirname, extname, join } from 'node:path';
const FF = process.env.FFMPEG ?? 'ffmpeg'; // ffmpeg on the PATH, or its path in FFMPEG

const SR = 22050, N = 2048, HOP = 256, FPS = SR / HOP; // analysis: mono, 11.6 ms frames
const OUT_SR = 44100; // output: stereo

function decode(file, sr, ch) {
  const buf = execFileSync(FF, ['-v', 'error', '-i', file, '-ac', String(ch), '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 2 ** 31 });
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
}

// ---- spectrum ----
const REV = new Uint32Array(N), COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), WIN = new Float64Array(N);
for (let i = 0, j = 0; i < N; i++) { REV[i] = j; let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; }
for (let k = 0; k < N / 2; k++) { COS[k] = Math.cos(-2 * Math.PI * k / N); SIN[k] = Math.sin(-2 * Math.PI * k / N); }
for (let k = 0; k < N; k++) WIN[k] = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / N);

function power(x, at, re, im, out) {
  for (let i = 0; i < N; i++) { const j = at + REV[i]; re[i] = j < x.length ? x[j] * WIN[REV[i]] : 0; im[i] = 0; }
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1, step = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < half; k++) {
      const wr = COS[k * step], wi = SIN[k * step], a = i + k, b = a + half;
      const vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
    }
  }
  for (let k = 0; k < N / 2; k++) out[k] = re[k] * re[k] + im[k] * im[k];
}

const NB = 24; // log-spaced bands, 50 Hz to 10 kHz: the timbre
const BAND = new Int8Array(N / 2).fill(-1), CHROMA = new Int8Array(N / 2).fill(-1); // bin -> band, bin -> pitch class
for (let k = 1; k < N / 2; k++) {
  const f = k * SR / N;
  if (f >= 50 && f < 10000) BAND[k] = Math.floor(NB * Math.log(f / 50) / Math.log(10000 / 50));
  if (f >= 65 && f < 4200) CHROMA[k] = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12;
}

/** Per frame: onset strength (spectral flux), RMS, the band energies and the chroma (which notes sound). */
function frames(x) {
  const n = Math.max(1, Math.floor((x.length - N) / HOP) + 1);
  const onset = new Float64Array(n), rms = new Float64Array(n), bands = [], chroma = [];
  const re = new Float64Array(N), im = new Float64Array(N), p = new Float64Array(N / 2);
  let prev = new Float64Array(N / 2);
  for (let t = 0; t < n; t++) {
    power(x, t * HOP, re, im, p);
    const b = new Float64Array(NB), c = new Float64Array(12), lg = new Float64Array(N / 2);
    let flux = 0, e = 0;
    for (let k = 1; k < N / 2; k++) {
      lg[k] = Math.log1p(1000 * p[k]);
      if (lg[k] > prev[k]) flux += lg[k] - prev[k];
      if (BAND[k] >= 0) b[BAND[k]] += p[k];
      if (CHROMA[k] >= 0) c[CHROMA[k]] += p[k];
      e += p[k];
    }
    for (let i = 0; i < NB; i++) b[i] = Math.log1p(1000 * b[i]);
    onset[t] = flux; rms[t] = Math.sqrt(e) / N; bands.push(b); chroma.push(c); prev = lg;
  }
  return { onset, rms, bands, chroma };
}

// ---- tempo and beats ----
function tempo(o) { // autocorrelation of the onset envelope, weighted toward ~110 BPM (so half and double lose)
  const m = o.reduce((a, b) => a + b, 0) / o.length, d = o.map((v) => v - m);
  const ac = (lag) => { let s = 0; for (let i = lag; i < d.length; i++) s += d[i] * d[i - lag]; return s / (d.length - lag); };
  let best = 0, bestLag = 0;
  const lo = Math.floor(FPS * 60 / 180), hi = Math.ceil(FPS * 60 / 60), vals = [];
  for (let lag = lo; lag <= hi; lag++) {
    vals[lag] = ac(lag);
    const w = vals[lag] * Math.exp(-0.5 * (Math.log2(FPS * 60 / lag / 110) / 0.9) ** 2);
    if (w > best) { best = w; bestLag = lag; }
  }
  const [a, b, c] = [vals[bestLag - 1] ?? 0, vals[bestLag], vals[bestLag + 1] ?? 0]; // parabolic peak
  const den = a - 2 * b + c;
  const lag = bestLag + (den < 0 ? 0.5 * (a - c) / den : 0);
  return 60 * FPS / lag;
}

/** Beat frames by dynamic programming (Ellis 2007): strong onsets, about one period apart. Follows small drifts. */
function beats(o, bpm) {
  const P = 60 * FPS / bpm, sd = Math.sqrt(o.reduce((a, v) => a + v * v, 0) / o.length) || 1;
  const on = o.map((v) => v / sd), D = new Float64Array(on.length), back = new Int32Array(on.length).fill(-1);
  for (let t = 0; t < on.length; t++) {
    let best = 0;
    for (let p = Math.max(0, t - Math.round(2 * P)); p <= t - Math.round(P / 2); p++) {
      const s = D[p] - 100 * Math.log((t - p) / P) ** 2;
      if (s > best) { best = s; back[t] = p; }
    }
    D[t] = on[t] + best;
  }
  let t = on.length - 1;
  for (let i = Math.max(0, on.length - Math.round(P)); i < on.length; i++) if (D[i] > D[t]) t = i;
  const out = [];
  for (; t >= 0; t = back[t]) out.push(t);
  return out.reverse();
}

// ---- finding the loop ----
const norm = (v) => { const s = Math.hypot(...v) || 1; return v.map((x) => x / s); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));

export function findLoops(file, opt = {}) {
  const { bpb = 4, min = 40, max = 240, anyPhase = false } = opt;
  const x = decode(file, SR, 1);
  const f = frames(x);
  const bpm0 = opt.bpm ?? tempo(f.onset);
  const bt = beats(f.onset, bpm0);
  const nb = bt.length - 1;
  const beat = []; // per beat: the mean of its frames
  for (let i = 0; i < nb; i++) {
    const a = bt[i], b = Math.max(bt[i + 1], a + 1);
    const bands = new Float64Array(NB), chroma = new Float64Array(12);
    let rms = 0, on = 0, low = 0;
    for (let t = a; t < b; t++) {
      for (let k = 0; k < NB; k++) bands[k] += f.bands[t][k];
      for (let k = 0; k < 12; k++) chroma[k] += f.chroma[t][k];
      rms += f.rms[t] ** 2;
    }
    on = f.onset[a] + (f.onset[a + 1] ?? 0);
    low = bands[0] + bands[1] + bands[2] + bands[3];
    beat.push({ t: a / FPS, bands: norm([...bands]), chroma: norm([...chroma]), rms: Math.sqrt(rms / (b - a)), on, low: low / (b - a) });
  }
  const bpm = 60 / ((beat.at(-1).t - beat[0].t) / (nb - 1));
  const medRms = [...beat.map((b) => b.rms)].sort((a, b) => a - b)[nb >> 1];
  const steady = beat.map((b) => b.rms > medRms * 0.5); // not the silence of an intro, not a fade-out

  // the first beat of a bar: the phase with the strongest onsets and bass (a guess, good enough for a start point)
  let phase = 0, phaseScore = -Infinity;
  for (let p = 0; p < bpb; p++) {
    let s = 0, n = 0;
    for (let i = p; i < nb; i += bpb) if (steady[i]) { s += beat[i].on / 10 + beat[i].low; n++; }
    if (n && s / n > phaseScore) { phaseScore = s / n; phase = p; }
  }

  // two bars on each side of the seam: what plays after it (the loop's start) should sound like what would have come
  // after the loop's end, and the end like what came before the start; the beats nearest the seam count most
  const C = 2 * bpb, sim = (i, j) => 0.5 * dot(beat[i].chroma, beat[j].chroma) + 0.5 * dot(beat[i].bands, beat[j].bands);
  const beatS = 60 / bpm, cands = [];
  for (let s = C; s < nb - C; s++) {
    if (!anyPhase && (s - phase) % bpb) continue;
    if (!steady[s] || !steady[s - 1]) continue;
    for (let L = bpb * Math.ceil(min / beatS / bpb); L * beatS <= max; L += bpb) {
      const e = s + L;
      if (e + C > nb) break;
      if (!steady[e] || !steady[e - 1]) continue;
      let score = 0, wsum = 0, lv = 0;
      for (let k = -C; k < C; k++) {
        const w = Math.exp(-Math.abs(k + 0.5) / bpb);
        score += w * sim(s + k, e + k); wsum += w;
        lv += Math.abs(db(beat[s + k].rms) - db(beat[e + k].rms)) / (2 * C);
      }
      score = score / wsum - 0.01 * lv;
      cands.push({ s, e, beats: L, bars: L / bpb, sec: beat[e].t - beat[s].t, score });
    }
  }
  if (!cands.length) throw new Error(`no loop of ${min}–${max} s fits (the steady part is ${(steady.filter(Boolean).length * beatS).toFixed(0)} s): try --min lower`);
  // the best match first; within 0.005 of each other, the longer loop (less repetition)
  cands.sort((a, b) => (Math.abs(a.score - b.score) < 0.005 ? b.beats - a.beats : b.score - a.score));
  const picked = [];
  // the same loop a bar or two later is no real choice: one per length and place
  for (const c of cands) if (!picked.some((p) => p.beats === c.beats && Math.abs(p.s - c.s) < 4 * bpb)) picked.push(c);
  return { bpm, bpmDetected: bpm0, beats: nb, phase, onset: f.onset, beatFrames: bt, candidates: picked };
}

/** The exact seam: align the end to the start on the onsets (±50 ms), then on the waveform (±12 ms). In output samples. */
function refine(mono, onset, sF, eF, bpb, bpm) {
  const W = Math.round(bpb * 60 / bpm * FPS); // a bar of frames on each side
  let best = -Infinity, dF = 0;
  for (let d = -4; d <= 4; d++) {
    let s = 0, aa = 0, bb = 0;
    for (let k = -W; k < W; k++) {
      const a = onset[sF + k] ?? 0, b = onset[eF + d + k] ?? 0;
      s += a * b; aa += a * a; bb += b * b;
    }
    const c = s / Math.sqrt(aa * bb || 1);
    if (c > best) { best = c; dF = d; }
  }
  const r = OUT_SR / FPS, sS = Math.round(sF * r), e0 = Math.round((eF + dF) * r);
  const w = Math.round(0.15 * OUT_SR), R = Math.round(r);
  let bestC = -Infinity, eS = e0;
  for (let d = -R; d <= R; d++) {
    let s = 0, aa = 0, bb = 0;
    for (let k = -w; k < w; k++) {
      const a = mono[sS + k] ?? 0, b = mono[e0 + d + k] ?? 0;
      s += a * b; aa += a * a; bb += b * b;
    }
    const c = s / Math.sqrt(aa * bb || 1);
    if (c > bestC) { bestC = c; eS = e0 + d; }
  }
  return { sS, eS, corr: bestC };
}

/** Writes the loop: song[start, end), its first `fade` seconds blended from what followed the end (so the seam plays
 * on as the song did there, reverb included, and turns into the start). */
export function writeLoop(file, found, cand, out, { fade = 0.25, bpb = 4 } = {}) {
  const st = decode(file, OUT_SR, 2), n = st.length / 2;
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = 0.5 * (st[2 * i] + st[2 * i + 1]);
  const { sS, eS, corr } = refine(mono, found.onset, found.beatFrames[cand.s], found.beatFrames[cand.e], bpb, found.bpm);
  const F = Math.min(Math.round(fade * OUT_SR), n - eS), len = eS - sS;
  const loop = new Float32Array(2 * len);
  for (let i = 0; i < len; i++) for (let c = 0; c < 2; c++) {
    const a = st[2 * (sS + i) + c];
    loop[2 * i + c] = i < F ? a * (i / F) + st[2 * (eS + i) + c] * (1 - i / F) : a;
  }
  const wav = (data, path) => execFileSync(FF, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(OUT_SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', path], { input: Buffer.from(data.buffer, data.byteOffset, data.byteLength) });
  wav(loop, out);
  const P = Math.min(8 * OUT_SR, len >> 1), seam = new Float32Array(4 * P);
  seam.set(loop.subarray(2 * (len - P)), 0);
  seam.set(loop.subarray(0, 2 * P), 2 * P);
  const seamPath = out.replace(/\.wav$/i, '') + '.seam.wav';
  wav(seam, seamPath);
  return { start: sS / OUT_SR, end: eS / OUT_SR, length: len / OUT_SR, corr, seamPath };
}

if (process.argv[1]?.endsWith('loop.mjs')) {
  const args = process.argv.slice(2), opt = {}, pos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--any-phase') opt.anyPhase = true;
    else if (a.startsWith('--')) opt[{ 'beats-per-bar': 'bpb' }[a.slice(2)] ?? a.slice(2)] = Number(args[++i]);
    else pos.push(a);
  }
  const [song, outArg] = pos;
  if (!song) { console.error('node tools/audio/loop.mjs <song> [out.wav] [--bpm N] [--beats-per-bar 4] [--min 40] [--max 240] [--fade 0.25] [--any-phase] [--top 8] [--pick N]'); process.exit(1); }
  const out = outArg ?? join(dirname(song), basename(song, extname(song)) + '.loop.wav');
  const found = findLoops(song, opt);
  const bpb = opt.bpb ?? 4;
  console.log(`tempo ${found.bpm.toFixed(1)} BPM (${found.beats} beats, ${bpb} to a bar${opt.bpm ? '' : `; detected ${found.bpmDetected.toFixed(1)}: if it is half or double, pass --bpm`})`);
  const top = found.candidates.slice(0, opt.top ?? 8);
  const t = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
  console.table(top.map((c, i) => ({ pick: i, from: t(found.beatFrames[c.s] / FPS), to: t(found.beatFrames[c.e] / FPS), bars: c.bars, seconds: +c.sec.toFixed(1), match: +c.score.toFixed(3) })));
  const pick = opt.pick ?? 0, cand = top[pick];
  if (!cand) { console.error(`no candidate ${pick}`); process.exit(1); }
  const r = writeLoop(song, found, cand, out, { fade: opt.fade ?? 0.25, bpb });
  console.log(`wrote ${out}: candidate ${pick}, ${cand.bars} bars, ${r.length.toFixed(3)} s (${t(r.start)} to ${t(r.end)} of the song), waveform match at the seam ${r.corr.toFixed(2)}`);
  console.log(`listen to the seam: ${r.seamPath} (the loop's last 8 s, then its first 8 s)`);
  console.log(`match: 1 = the two sides of the seam sound the same; the lower, the more likely the seam is heard: listen to it`);
}
