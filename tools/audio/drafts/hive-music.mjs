// DRAFT: a loop for Hive, composed and played in code. node tools/audio/drafts/hive-music.mjs <out.mp3>
// "Six sides": 6/8, for the six sides of a cell. F major (the key of the menus and of the interface's sounds), an
// eighth is 0.32 s, 32 bars = 61.44 s: A A' B A''. Felt piano, a soft pad, a round bass, the interface's wooden blocks,
// a shaker. Every note is written into a ring as long as the loop, so tails ring on over the seam.
import { execFileSync, spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { hz, random, SR } from '../synth.mjs';

const E8 = 0.32, BAR = 6 * E8, BARS = 32, N = Math.round(BARS * BAR * SR);
const r = random(6), L = new Float64Array(N), R = new Float64Array(N), sendL = new Float64Array(N), sendR = new Float64Array(N);
const midi = (n) => Math.round(69 + 12 * Math.log2(hz(n) / 440)), freq = (m) => 440 * 2 ** ((m - 69) / 12);
const human = (s) => (r() - 0.5) * 2 * s;

/** Adds a mono note to the ring at t (s), panned (-1 to 1), with its share of the room. */
function put(x, t, amp, pan, wet) {
  const from = Math.round(t * SR), l = amp * Math.cos((pan + 1) * Math.PI / 4), g = amp * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < x.length; i++) { const k = (((from + i) % N) + N) % N; L[k] += l * x[i]; R[k] += g * x[i]; sendL[k] += wet * l * x[i]; sendR[k] += wet * g * x[i]; }
}

/** The wood a hammer's knock is heard through: [Hz, how narrow, level]. */
const BOARD = [[115, 3, 1], [210, 4, 0.8], [390, 4, 0.7], [720, 3, 0.5], [1350, 2.5, 0.3]];
/** The hammer reaching the strings: a short thud in the soundboard, more of a note the higher it is. */
function knock(n) {
  const x = new Float64Array(n), len = Math.min(n, Math.round(0.09 * SR)), hit = new Float64Array(len);
  for (let i = 0; i < len; i++) hit[i] = (r() * 2 - 1) * Math.exp(-i / (0.0035 * SR));
  for (const [f, q, a] of BOARD) {
    const w = 2 * Math.PI * f * (1 + human(0.04)) / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < len; i++) { const y = (al * (hit[i] - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = hit[i]; y2 = y1; y1 = y; x[i] += a * y * (1 - i / len); }
  }
  return x;
}
/**
 * A felt piano. What keeps it from sounding like a machine, above all in the high notes: three strings a little apart
 * that beat against each other; partials ever further from whole multiples the higher the note; a quick fall and then a
 * long quiet ring; the felt, which takes the top off high notes; the knock; and no two notes with the same mixture.
 */
function piano(m, len, vel) {
  const f = freq(m), up = Math.max(0, (m - 60) / 12), ring = Math.min(5, 4.4 * 2 ** ((60 - m) / 36));
  const n = Math.round(Math.min(len + 0.5, ring) * SR), x = new Float64Array(n), rel = Math.round(len * SR);
  const B = 0.00035 * 2 ** (up * 1.5), slope = 0.55 - 0.38 * vel + 0.24 * up, rise = (0.0025 + 0.0035 * (1 - vel)) * SR;
  const strings = [0, 1, 2].map((k) => 1 + ((k - 1) * 0.00035 + human(0.00018)) * (1 + 0.5 * up));
  for (let p = 1; p <= 12; p++) {
    const fp = f * p * Math.sqrt(1 + B * p * p);
    if (fp > 7000) break;
    // where the hammer meets the string some partials are weak: an eighth of its length from the end
    const a = Math.exp(-(p - 1) * slope) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * p / 8.3)) / Math.sin(Math.PI / 8.3) / (1 + 0.6 * (p - 1))) * (1 + human(0.2));
    const slow = Math.log(1000) / (ring / (1 + 0.28 * (p - 1)) * SR), fast = slow * (2.8 + 0.6 * up), after = 0.42 + human(0.07);
    strings.forEach((det, k) => {
      const w = 2 * Math.PI * fp * det / SR, ph = human(0.5), g = a * [0.3, 0.4, 0.3][k];
      for (let i = 0; i < n; i++) x[i] += g * Math.sin(w * i + ph) * ((1 - after) * Math.exp(-fast * i) + after * Math.exp(-slow * i));
    });
  }
  const thud = knock(n), much = (0.55 + 0.5 * up) * (0.5 + vel);
  for (let i = 0; i < n; i++) x[i] = (x[i] * (1 - Math.exp(-i / rise)) + much * thud[i]) * (i > rel ? Math.exp(-(i - rel) / ((0.1 + 0.08 * up) * SR)) : 1) * Math.min(1, (n - i) / 400);
  return x;
}
/** A pad voice: a few soft partials that breathe, slow to come and to go. */
function pad(m, len, side) {
  const f = freq(m), n = Math.round((len + 1.4) * SR), x = new Float64Array(n), ph = r() * 6.28;
  for (const [p, a] of [[1, 1], [2, 0.42], [3, 0.24], [4, 0.12], [6, 0.05]]) for (const d of [-1, 1]) {
    const w = 2 * Math.PI * f * p * (1 + (d * 0.0017 + side * 0.0006)) / SR, o = r() * 6.28;
    for (let i = 0; i < n; i++) x[i] += 0.5 * a * Math.sin(w * i + o);
  }
  for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= Math.min(1, t / 0.9) ** 1.5 * (t > len ? Math.max(0, 1 - (t - len) / 1.4) ** 1.5 : 1) * (1 + 0.12 * Math.sin(2 * Math.PI * 0.23 * t + ph)); }
  return x;
}
function bass(m, len) {
  const w = 2 * Math.PI * freq(m) / SR, n = Math.round((len + 0.15) * SR), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; x[i] = (Math.sin(w * i) + 0.35 * Math.sin(2 * w * i) * Math.exp(-t * 3) + 0.14 * Math.sin(3 * w * i) * Math.exp(-t * 6)) * (1 - Math.exp(-t / 0.007)) * Math.exp(-t * 0.9) * (t > len ? Math.max(0, 1 - (t - len) / 0.15) : 1); }
  return x;
}
function block(m) {
  const f = freq(m), n = Math.round(0.6 * SR), x = new Float64Array(n);
  for (const [q, a, t60] of [[1, 1, 0.34], [3.95, 0.34, 0.1], [9.3, 0.1, 0.03], [0.42, 0.3, 0.07]]) {
    const w = 2 * Math.PI * f * q * (q === 1 ? 1 : 1 + human(0.01)) / SR, k = Math.log(1000) / (t60 * (1 + human(0.12)) * SR), g = a * (q === 1 ? 1 : 1 + human(0.3));
    if (f * q < 9000) for (let i = 0; i < n; i++) x[i] += g * Math.sin(w * i) * Math.exp(-k * i) * (1 - Math.exp(-i / 40));
  }
  const touch = knock(n);
  for (let i = 0; i < n; i++) x[i] += 0.5 * touch[i];
  return x;
}
function shaker(len) {
  const n = Math.round(len * 3 * SR), x = new Float64Array(n); let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += 0.55 * (w - a); b += 0.35 * (a - b); const t = i / SR; x[i] = (a - b) * Math.min(1, t / 0.018) * Math.exp(-t / (len * 0.45)); }
  return x;
}
function thump() {
  const n = Math.round(0.28 * SR), x = new Float64Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (52 + 45 * Math.exp(-t / 0.03)) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.07) * (1 - Math.exp(-t / 0.003)); }
  return x;
}

// ---- the piece ---- a chord: [bass, bass on the second beat, the pad's voices, the left hand's five notes above]
const C = {
  F: ['F2', 'C3', 'A3 C4 G4', 'C3 A3 C4 G4 C4'], Am: ['A2', 'E2', 'G3 C4 E4', 'E3 G3 C4 E4 C4'], Bb: ['Bb2', 'F2', 'A3 D4 F4', 'F3 A3 D4 F4 D4'],
  Cs: ['C3', 'G2', 'Bb3 D4 F4', 'G3 Bb3 D4 F4 D4'], C7: ['C3', 'G2', 'Bb3 E4 G4', 'G3 Bb3 E4 G4 E4'], Dm: ['D3', 'A2', 'A3 C4 F4', 'A3 C4 E4 F4 C4'],
  Gm: ['G2', 'D3', 'Bb3 D4 F4', 'D3 Bb3 D4 F4 D4'], GB: ['B2', 'G2', 'G3 D4 F4', 'G3 B3 D4 F4 D4'], Bbm: ['Bb2', 'F2', 'G3 Db4 F4', 'F3 G3 Db4 F4 Db4'],
};
const CHORDS = 'F Am Bb Cs Dm Gm C7 F | F Am Bb Cs Dm Gm C7 F | Bb Am Gm Cs Dm GB Bbm C7 | F Am Bb Cs Dm Gm F Cs'.split(' ').filter((c) => c !== '|');
// a tune: bars parted by /, each note as name:start:length in eighths
const A1 = 'A4:0:2 C5:2:1 F5:3:3 / E5:0:3 C5:3:2 D5:5:1 / D5:0:3 F5:3:2 D5:5:1 / C5:0:5';
const TUNE = [
  A1, 'A4:0:2 D5:2:1 A5:3:3 / G5:0:2 F5:2:1 D5:3:2 Bb4:5:1 / C5:0:2 D5:2:1 G5:3:2 E5:5:1 / F5:0:5',
  A1, 'A5:0:2 G5:2:1 F5:3:2 E5:5:1 / D5:0:3 Bb4:3:2 D5:5:1 / E5:0:2 D5:2:1 C5:3:2 G4:5:1 / A4:0:5',
  '/ / / / / / / ',
  A1, 'A4:0:2 D5:2:1 A5:3:3 / G5:0:2 F5:2:1 D5:3:2 E5:5:1 / F5:0:5 / G4:3:2 G4:5:1',
].join(' / ');
const BLOCKS = [
  '/ / / G5:2:1 C6:3:1 F6:4:1 / / / / A5:2:1 C6:3:1 F6:4:1', '/ / / G5:2:1 C6:3:1 F6:4:1 / / / / C6:2:1 A5:3:1 F5:4:1',
  'D6:0:2 C6:2:1 A5:3:3 / C6:0:2 A5:2:1 E5:3:3 / Bb5:0:2 A5:2:1 G5:3:2 F5:5:1 / G5:0:3 C6:4:1 / F5:0:2 A5:2:1 D6:3:3 / B5:0:2 D6:2:1 G5:3:3 / Db6:0:3 Bb5:3:2 G5:5:1 / C6:0:3 Bb5:3:2 G5:5:1',
  'F6:3:1 / C6:3:1 / D6:3:1 F6:4:1 / G5:2:1 C6:3:1 F6:4:1 / A5:3:1 D6:4:1 / Bb5:3:1 / C6:2:1 A5:3:1 F5:4:1 / ',
].join(' / ');
const bars = (s) => s.split('/').map((b) => b.trim().split(/\s+/).filter(Boolean).map((n) => { const [p, a, l] = n.split(':'); return [midi(p), +a, +l]; }));
const tune = bars(TUNE), second = bars(BLOCKS);
if (tune.length !== BARS || second.length !== BARS || CHORDS.length !== BARS) throw new Error(`bars: ${tune.length}, ${second.length}, ${CHORDS.length}`);

for (let b = 0; b < BARS; b++) {
  const at = b * BAR, part = Math.floor(b / 8), [lo, up, voices, left] = C[CHORDS[b]], turn = b % 8 === 7;
  const swell = [0.8, 0.95, 0.9, 1][part];
  put(bass(midi(lo), E8 * 2.8), at + 0.004, 0.22 * swell, 0, 0.04);
  if (part > 0) put(bass(midi(up), E8 * 2.6), at + 3 * E8, 0.15 * swell, 0, 0.04);
  voices.split(' ').forEach((v, k) => { const pan = [-0.7, 0.7, -0.3, 0.4][k]; put(pad(midi(v), BAR, pan), at - 0.25, 0.05 * swell, pan, 0.5); });
  // the left hand: a broken chord, sparser in the first part and where the tune rests
  left.split(' ').forEach((v, k) => {
    if (part === 0 && (k === 1 || k === 4)) return;
    if (turn && k === 4) return;
    put(piano(midi(v), E8 * 2.2, 0.25), at + (k + 1) * E8 + human(0.008), 0.085 * (k === 2 ? 1.15 : 1) * (1 + human(0.1)), -0.25, 0.25);
  });
  for (const [m, s, len] of tune[b]) {
    const v = (s === 0 ? 0.62 : s === 3 ? 0.56 : 0.44) + human(0.04);
    put(piano(m, len * E8 * 1.05, v * (m > 74 ? 0.85 : 1)), at + s * E8 + human(0.009), 0.42 * v, 0.12, 0.38);
  }
  for (const [m, s] of second[b]) put(block(m), at + s * E8 + human(0.005), (part === 2 ? 0.22 : 0.11) * (s === 0 || s === 3 ? 1 : 0.82), part === 2 ? 0.05 : 0.45, 0.4);
  if (part === 2) for (const [m, s, len] of second[b]) if (len >= 2) put(piano(m - 12, len * E8, 0.3), at + s * E8 + human(0.007), 0.07, 0.15, 0.35); // the piano sings along below
  if (part > 0) for (let k = 0; k < 6; k++) put(shaker(k % 3 === 0 ? 0.075 : 0.05), at + k * E8 - 0.012 + human(0.004), [0.24, 0.09, 0.14, 0.2, 0.09, 0.155][k] * (part === 2 ? 0.8 : 1), 0.35, 0.1);
  if (part > 0) put(thump(), at, 0.2, 0, 0.03);
  if (part === 1 || part === 3) put(block(midi('C5')), at + 3 * E8, 0.03, -0.4, 0.3);
}

// ---- the room ---- a network of eight delays; the loop goes through twice and the second time is kept
function room(inL, inR, t60 = 1.7, dark = 0.28) {
  const len = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((n) => Math.round(n * 1.7)), d = len.map((n) => new Float64Array(n)), low = new Float64Array(8), v = new Float64Array(8);
  const g = len.map((n) => 10 ** (-3 * n / (t60 * SR))), oL = new Float64Array(N), oR = new Float64Array(N);
  for (let i = 0; i < 2 * N; i++) {
    let sum = 0;
    for (let k = 0; k < 8; k++) { low[k] += (1 - dark) * (d[k][i % len[k]] - low[k]); v[k] = low[k]; sum += v[k]; }
    const j = i % N;
    for (let k = 0; k < 8; k++) d[k][i % len[k]] = (k % 2 ? inR[j] : inL[j]) + g[k] * (v[k] - sum / 4);
    if (i >= N) { oL[j] = v[0] - v[2] + v[4] - v[6]; oR[j] = v[1] - v[3] + v[5] - v[7]; }
  }
  return [oL, oR];
}
const [wL, wR] = room(sendL, sendR);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(1.2 * (L[i] + 0.42 * wL[i])); R[i] = Math.tanh(1.2 * (R[i] + 0.42 * wR[i])); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }

const out = process.argv[2], tmp = `${out}.wav`, pcm = Buffer.alloc(44 + N * 8);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 8, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(3, 20); pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 8, 28); pcm.writeUInt16LE(8, 32); pcm.writeUInt16LE(32, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 8, 40);
for (let i = 0; i < N; i++) { pcm.writeFloatLE(L[i] * 0.8 / peak, 44 + i * 8); pcm.writeFloatLE(R[i] * 0.8 / peak, 48 + i * 8); }
writeFileSync(tmp, pcm);
const FF = process.env.FFMPEG ?? 'ffmpeg';
const said = spawnSync(FF, ['-hide_banner', '-nostats', '-i', tmp, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const m = JSON.parse(said.slice(said.lastIndexOf('{'), said.lastIndexOf('}') + 1));
execFileSync(FF, ['-v', 'error', '-y', '-i', tmp, '-af', `volume=${Math.min(-20 - m.input_i, -1.5 - m.input_tp).toFixed(2)}dB`, '-c:a', 'libmp3lame', '-b:a', '112k', out]); // as build.mjs: -20 LUFS
if (!process.argv.includes('--wav')) rmSync(tmp);
export { piano, block, midi };
const seam = Math.max(Math.abs(L[0] - L[N - 1]), Math.abs(R[0] - R[N - 1]));
console.log({ seconds: N / SR, peak: +peak.toFixed(2), lufs: m.input_i, range: m.input_lra, seam: +seam.toFixed(4) });
