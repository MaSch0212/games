// DRAFT: "Six sides", the third arrangement, with one of several leads. Not in the app.
// node tools/audio/drafts/six-sides.mjs <folder> [lead ...]   writes six-sides-<lead>.mp3 (all leads without a name)
//
// 6/8, F major, an eighth is 0.32 s, 32 bars = 61.44 s: A, A' (all in), B (falls back and builds), A'' (fullest). The tune
// is an octave below the second draft (hive-music.mjs), where it does not stand out over a puzzle. What was missing there,
// measured against the app's tracks: air above 2 kHz (5 to 9 dB less), width in the mids, and movement. So: a stereo pad
// whose tone opens and closes, a low second voice that answers the tune, brushes and a shaker from both sides, a bass that
// leads on into the next bar, echoes. Every note is written into a ring as long as the loop, so tails ring on over the seam.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { hz, random, SR } from '../synth.mjs';

const E8 = 0.32, BAR = 6 * E8, BARS = 32, N = Math.round(BARS * BAR * SR), TAU = 2 * Math.PI;
const midi = (n) => Math.round(69 + 12 * Math.log2(hz(n) / 440)), freq = (m) => 440 * 2 ** ((m - 69) / 12);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let r = random(6);
const human = (s) => (r() - 0.5) * 2 * s;

/** A place to mix into: dry sound, what goes to the room, what goes to the echo; each left and right. */
const bus = () => ({ dry: [new Float64Array(N), new Float64Array(N)], room: [new Float64Array(N), new Float64Array(N)], echo: [new Float64Array(N), new Float64Array(N)] });
/** Adds a note at t (s). x: mono, or [left, right]. */
function put(b, x, t, amp, { pan = 0, wet = 0.2, echo = 0 } = {}) {
  const two = Array.isArray(x), from = Math.round(t * SR), g = [amp * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, amp * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2];
  for (const c of [0, 1]) {
    const s = two ? x[c] : x, dry = b.dry[c], room = b.room[c], ech = b.echo[c];
    for (let i = 0, k = ((from % N) + N) % N; i < s.length; i++, k = k + 1 === N ? 0 : k + 1) { const v = g[c] * s[i]; dry[k] += v; room[k] += wet * v; if (echo) ech[k] += echo * v; }
  }
}
/** Noise around f, as a new array. */
function noise(n, f, q, env) {
  const x = new Float64Array(n), g = Math.tan(Math.PI * f / SR), k = 1 / q; let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const v = (a + g * (r() * 2 - 1 - b)) / (1 + g * (g + k)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; x[i] = k * v * env(i / SR); }
  return x;
}

// ---- the band ----
/** A felt piano, for the broken chords. */
function piano(m, len, vel) {
  const f = freq(m), up = Math.max(0, (m - 60) / 12), ring = Math.min(5, 4.4 * 2 ** ((60 - m) / 36)), n = Math.round(Math.min(len + 0.5, ring) * SR), x = new Float64Array(n), rel = Math.round(len * SR);
  const slope = 0.42 - 0.38 * vel + 0.24 * up, rise = (0.0025 + 0.0035 * (1 - vel)) * SR;
  for (let p = 1; p <= 10; p++) {
    const fp = f * p * Math.sqrt(1 + 0.00035 * 2 ** (up * 1.5) * p * p); if (fp > 6000) break;
    const a = Math.exp(-(p - 1) * slope) * (1 + human(0.2)), slow = Math.log(1000) / (ring / (1 + 0.28 * (p - 1)) * SR), fast = slow * 2.8;
    for (const [det, g] of [[1 - 0.0004, 0.5], [1 + 0.0003 + human(0.0002), 0.5]]) { const w = TAU * fp * det / SR, ph = human(0.5); for (let i = 0; i < n; i++) x[i] += g * a * Math.sin(w * i + ph) * (0.58 * Math.exp(-fast * i) + 0.42 * Math.exp(-slow * i)); }
  }
  const thud = noise(n, 330, 1.2, (t) => Math.exp(-t / 0.006));
  for (let i = 0; i < n; i++) x[i] = (x[i] * (1 - Math.exp(-i / rise)) + 0.5 * thud[i]) * (i > rel ? Math.exp(-(i - rel) / (0.12 * SR)) : 1) * Math.min(1, (n - i) / 400);
  return x;
}
/** A pad voice in stereo: a few strings per side, each a little out of tune, behind a filter that opens and closes (`open` at a time, in Hz). */
function pad(m, at, len, open) {
  const f = freq(m), n = Math.round((len + 1.6) * SR), out = [new Float64Array(n), new Float64Array(n)], dip = (t) => 1 - 0.2 * Math.exp(-(t % (3 * E8)) / 0.16); // makes room for each beat
  for (const x of out) for (const d of [-5.5, 0.8, 6]) {
    const cents = d + human(1.5), w = TAU * f * 2 ** (cents / 1200) / SR;
    for (let p = 1; p <= 9; p++) {
      const o = r() * TAU, wp = w * p; let a = 0;
      for (let i = 0; i < n; i++) {
        if (i % 64 === 0) { const c = open(at + i / SR); a = (p === 1 ? 0.2 : 0.34) / p ** 0.95 / (1 + (f * p / c) ** 2.4); }
        x[i] += a * Math.sin(wp * i + o);
      }
    }
  }
  for (const x of out) for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= Math.sin(Math.PI / 2 * clamp(t / 0.8)) ** 2 * (t > len ? Math.cos(Math.PI / 2 * clamp((t - len) / 1.6)) ** 2 : 1) * dip(t + 0.3 * E8); }
  return out;
}
function bass(m, len, vel) {
  const w = TAU * freq(m) / SR, n = Math.round((len + 0.15) * SR), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR, b = Math.exp(-t * 5); x[i] = Math.tanh(1.5 * vel * (Math.sin(w * i) + (0.22 + 0.4 * b) * Math.sin(2 * w * i) + (0.06 + 0.26 * b) * Math.sin(3 * w * i) + 0.12 * b * Math.sin(4 * w * i))) * (1 - Math.exp(-t / 0.006)) * Math.exp(-t * 1.1) * (t > len ? clamp(1 - (t - len) / 0.15) : 1); }
  return x;
}
/** The interface's wooden block, softer. */
function block(m) {
  const f = freq(m), n = Math.round(0.5 * SR), x = noise(n, 1300, 1.2, (t) => 0.35 * Math.exp(-t / 0.003));
  for (const [q, a, t60] of [[1, 1, 0.38], [3.95, 0.22, 0.1], [0.42, 0.25, 0.07]]) { const w = TAU * f * q / SR, k = Math.log(1000) / (t60 * SR); for (let i = 0; i < n; i++) x[i] += a * Math.sin(w * i) * Math.exp(-k * i) * (1 - Math.exp(-i / 60)); }
  return x;
}
const shaker = (len) => noise(Math.round(len * 3 * SR), 4600 + human(400), 1.3, (t) => Math.min(1, t / 0.016) * Math.exp(-t / (len * 0.45)));
const brush = () => noise(Math.round(0.4 * SR), 2500 + human(200), 0.8, (t) => Math.min(1, t / 0.012) * (0.75 * Math.exp(-t / 0.045) + 0.25 * Math.exp(-t / 0.13)));
function thump() {
  const n = Math.round(0.3 * SR), x = noise(n, 900, 0.8, (t) => 0.12 * Math.exp(-t / 0.004)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (54 + 62 * Math.exp(-t / 0.025)) / SR; x[i] += Math.sin(ph) * Math.exp(-t / 0.085) * (1 - Math.exp(-t / 0.003)); }
  return x;
}

// ---- what can sing ----
/** One voice that goes from note to note without letting go, as a wind or a synth does. tone(phase, loudness, t, f): one sample. */
function line(b, notes, { tone, rise = 0.045, fall = 0.18, glide = 0.03, vibrato = 0.0045, detune = 0, breath = 0, amp, ...where }) {
  const phrases = [];
  for (const n of notes) { const last = phrases.at(-1)?.at(-1); if (last && n.t - (last.t + last.len) < 0.06) phrases.at(-1).push(n); else phrases.push([n]); }
  for (const ph of phrases) {
    const t0 = ph[0].t, end = ph.at(-1).t + ph.at(-1).len - t0, n = Math.round((end + fall * 5) * SR), out = [new Float64Array(n), new Float64Array(n)];
    const air = breath ? noise(n, freq(ph[0].m) * 2.2, 1.1, () => 1) : null;
    for (const c of [0, 1]) {
      let p = 0, f = freq(ph[0].m), k = 0, e = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR; while (k + 1 < ph.length && t >= ph[k + 1].t - t0) k++;
        const note = ph[k], own = t - (note.t - t0), on = t < end;
        f += (freq(note.m) - f) / (glide * SR);
        const aim = on ? note.v * (0.8 + 0.2 * Math.min(1, own / 0.25)) * (1 - 0.18 * clamp((own - 0.5) / 1.5)) * (own < 0.05 && k ? 0.82 : 1) : 0;
        e += (aim - e) / ((aim > e ? rise : on ? 0.08 : fall) * SR);
        const vib = 1 + vibrato * clamp((own - 0.3) / 0.5) * Math.sin(TAU * 4.7 * t);
        p += TAU * f * vib * 2 ** ((c ? detune : -detune) / 1200) / SR;
        out[c][i] = e * (tone(p, e, t, f) + (air ? breath * air[i] * (1 + 2 * Math.exp(-own / 0.05)) : 0));
      }
    }
    put(b, out, t0, amp, where);
  }
}
const partials = (p, a) => { let s = 0; for (let k = 0; k < a.length; k++) if (a[k]) s += a[k] * Math.sin((k + 1) * p); return s; };
/**
 * A soft synth, in stereo: three saws a side, a little apart and never quite still, behind a filter that opens with each note
 * and closes again. No glide and no vibrato, and the filter follows the note: one voice that slides and wobbles, with hardly
 * a partial left up high, is a theremin (the owner: a UFO). rise, fall, close: seconds; tone: how far it opens.
 */
function poly(m, len, vel, { rise = 0.03, fall = 0.25, close = 0.35, tone = 1, hold = 0.6 } = {}) {
  const f = freq(m), n = Math.round((len + fall * 4) * SR), out = [new Float64Array(n), new Float64Array(n)];
  for (const x of out) for (const d of [-7, 0.5, 7.5]) {
    const ph0 = r() * TAU, drift = r() * TAU, cents = d + human(1.2);
    for (let p = 1; p <= 14 && f * p < 7000; p++) {
      const w = TAU * f * 2 ** (cents / 1200) * p / SR, o = ph0 * p; let a = 0, to = 0, ph = o;
      for (let i = 0; i < n; i++) {
        if (i % 64 === 0) { const t = i / SR, c = 380 + 1.1 * f + tone * vel * (900 + 1.3 * f) * (0.35 + 0.65 * Math.exp(-t / close)); to = 0.3 / p ** 0.9 / Math.sqrt(1 + (f * p / c) ** 4); if (!i) a = to; }
        a += (to - a) * 0.02;
        ph += w * (1 + 0.0004 * Math.sin(TAU * 0.6 * i / SR + drift));
        x[i] += a * Math.sin(ph);
      }
    }
  }
  for (const x of out) for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= (1 - Math.exp(-t / rise)) * (hold + (1 - hold) * Math.exp(-t / 0.4)) * (t > len ? Math.exp(-(t - len) / fall) : 1) * Math.min(1, (n - i) / 600); }
  return out;
}
/** A clarinet, low: the odd partials. */
const reed = (p, e) => partials(p, [1, 0.05, 0.42 * (0.5 + e), 0.05, 0.2 * e, 0.03, 0.09 * e]);
/** An electric piano: a tine that is bright when struck and round after, and goes slowly from side to side. */
function tines(m, len, vel) {
  const f = freq(m), n = Math.round((len + 0.9) * SR), out = [new Float64Array(n), new Float64Array(n)], o = r() * TAU;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = TAU * f * t, bell = 0.1 * vel * Math.exp(-t / 0.07) * Math.sin(w * 7.02);
    const v = (Math.sin(w + (0.25 + 1.5 * vel * Math.exp(-t / 0.35)) * Math.sin(w * 1.0006)) + 0.25 * Math.sin(2 * w) * Math.exp(-t / 0.5) + bell) * (1 - Math.exp(-t / 0.0025)) * Math.exp(-t / 1.15) * (t > len ? Math.exp(-(t - len) / 0.16) : 1) * Math.min(1, (n - i) / 400);
    const side = 0.22 * Math.sin(TAU * 3.1 * t + o); out[0][i] = v * (1 + side); out[1][i] = v * (1 - side);
  }
  return out;
}
/** A kalimba with a cloth under its tines: a round note, a small thumb, a wooden box. */
function kalimba(m, vel) {
  const f = freq(m), n = Math.round(1.5 * SR), x = noise(n, 1500, 1, (t) => 0.3 * vel * Math.exp(-t / 0.004));
  for (const [q, a, d] of [[1, 1, 0.34], [1.003, 0.4, 0.5], [2.0, 0.12, 0.16], [5.42, 0.16 * vel, 0.05]]) { const w = TAU * f * q / SR; for (let i = 0; i < n; i++) x[i] += a * Math.sin(w * i) * Math.exp(-i / (d * SR)) * (1 - Math.exp(-i / 70)); }
  const box = noise(n, 230, 3, (t) => 0.8 * Math.exp(-t / 0.02));
  for (let i = 0; i < n; i++) x[i] = (x[i] + box[i]) * Math.min(1, (n - i) / 400);
  return x;
}

// ---- the piece ---- a chord: [bass, bass on the second beat, the pad's voices, the left hand's five notes above]
const C = {
  F: ['F2', 'C3', 'A3 C4 G4', 'C3 A3 C4 G4 C4'], Am: ['A2', 'E2', 'G3 C4 E4', 'E3 G3 C4 E4 C4'], Bb: ['Bb2', 'F2', 'A3 D4 F4', 'F3 A3 D4 F4 D4'],
  Cs: ['C3', 'G2', 'Bb3 D4 F4', 'G3 Bb3 D4 F4 D4'], C7: ['C3', 'G2', 'Bb3 E4 G4', 'G3 Bb3 E4 G4 E4'], Dm: ['D3', 'A2', 'A3 C4 F4', 'A3 C4 E4 F4 C4'],
  Gm: ['G2', 'D3', 'Bb3 D4 F4', 'D3 Bb3 D4 F4 D4'], GB: ['B2', 'G2', 'G3 D4 F4', 'G3 B3 D4 F4 D4'], Bbm: ['Bb2', 'F2', 'G3 Db4 F4', 'F3 G3 Db4 F4 Db4'],
};
const CHORDS = 'F Am Bb Cs Dm Gm C7 F  F Am Bb Cs Dm Gm C7 F  Bb Am Gm Cs Dm GB Bbm C7  F Am Bb Cs Dm Gm F Cs'.split(/\s+/);
// bars parted by /, each note as name:start:length in eighths
const A1 = 'A4:0:2 C5:2:1 F5:3:3 / E5:0:3 C5:3:2 D5:5:1 / D5:0:3 F5:3:2 D5:5:1 / C5:0:5';
const TUNE = [
  A1, 'A4:0:2 D5:2:1 A5:3:3 / G5:0:2 F5:2:1 D5:3:2 Bb4:5:1 / C5:0:2 D5:2:1 G5:3:2 E5:5:1 / F5:0:5',
  A1, 'A5:0:2 G5:2:1 F5:3:2 E5:5:1 / D5:0:3 Bb4:3:2 D5:5:1 / E5:0:2 D5:2:1 C5:3:2 G4:5:1 / A4:0:5',
  'D5:0:2 C5:2:1 A4:3:3 / C5:0:2 A4:2:1 E4:3:3 / Bb4:0:2 A4:2:1 G4:3:2 F4:5:1 / G4:0:3 C5:3:2 / F4:0:2 A4:2:1 D5:3:3 / B4:0:2 D5:2:1 G4:3:3 / Db5:0:3 Bb4:3:2 G4:5:1 / C5:0:3 Bb4:3:2 G4:5:1',
  A1, 'A4:0:2 D5:2:1 A5:3:3 / G5:0:2 F5:2:1 D5:3:2 E5:5:1 / F5:0:5 / G4:3:2 G4:5:1',
].join(' / ');
// the second voice, low: it holds, and moves where the tune rests
const LOW = [
  '/ / / E3:3:1 F3:4:1 G3:5:1 / A3:0:6 / G3:0:6 / E3:0:6 / C3:0:3 E3:3:1 F3:4:1 G3:5:1',
  'A3:0:6 / G3:0:6 / F3:0:6 / F3:0:3 G3:3:1 A3:4:1 Bb3:5:1 / A3:0:6 / G3:0:3 F3:3:3 / E3:0:6 / F3:0:2 C4:2:1 A3:3:3',
  '/ / / E3:3:1 F3:4:1 G3:5:1 / A3:0:6 / G3:0:3 B3:3:3 / Bb3:0:6 / G3:0:3 E3:3:3',
  'F3:0:3 A3:3:3 / G3:0:6 / F3:0:3 A3:3:3 / G3:0:3 Bb3:3:1 A3:4:1 G3:5:1 / F3:0:3 A3:3:3 / Bb3:0:3 D3:3:3 / C3:0:2 F3:2:1 A3:3:3 / G3:0:6',
].join(' / ');
// the wooden blocks: a few answers, an octave below the second draft's
const WOOD = [
  '/ / / G4:2:1 C5:3:1 F5:4:1 / / / / ', '/ / / G4:2:1 C5:3:1 F5:4:1 / / / / C5:2:1 A4:3:1 F4:4:1',
  '/ / / / / / / ', '/ F5:4:1 / / G4:2:1 C5:3:1 F5:4:1 / / D5:4:1 / C5:2:1 A4:3:1 F4:4:1 / ',
].join(' / ');
const bars = (s, name) => { const all = s.split('/').map((b) => b.trim().split(/\s+/).filter(Boolean).map((n) => { const [p, a, l] = n.split(':'); return [midi(p), +a, +l]; })); if (all.length !== BARS) throw new Error(`${name}: ${all.length} bars`); return all; };
// (B an octave higher than written: the peak of the piece, a D5 when it is sung)
const deep = bars(TUNE, 'tune'), tune = deep.map((bar, b) => (b >= 16 && b < 24 ? bar.map(([m, ...x]) => [m + 12, ...x]) : bar)), low = bars(LOW, 'low'), wood = bars(WOOD, 'wood');
const timed = (all, up, vel) => all.flatMap((bar, b) => bar.map(([m, s, len]) => ({ t: b * BAR + s * E8 + human(0.006), m: m + up, len: len * E8, v: vel(b, s) }))).map((n, i, a) => { const next = a[i + 1]; return next && next.t - n.t - n.len < 0.05 ? { ...n, len: next.t - n.t } : n; });
/** How far the pad is open, in Hz: breathes over eight bars, widest at the end of B and in the last part. */
const open = (t) => { const b = ((t / BAR) + BARS) % BARS, part = b / 8; return (part < 1 ? 900 : part < 2 ? 1350 : part < 3 ? lerp(700, 2300, (part - 2) ** 1.5) : lerp(2100, 1000, (part - 3) ** 2)) * (1 + 0.28 * Math.sin(TAU * b / 4 - 1)); };

function band() {
  r = random(6);
  const b = bus();
  for (let bar = 0; bar < BARS; bar++) {
    const at = bar * BAR, part = Math.floor(bar / 8), k8 = bar % 8, [lo, up, voices, left] = C[CHORDS[bar]], next = midi(C[CHORDS[(bar + 1) % BARS]][0]);
    const drums = part === 1 || part === 3 ? 1 : part === 2 ? clamp((k8 - 2) / 5) : clamp((k8 - 5) / 4), swell = [0.82, 1, 0.9, 1.05][part];
    put(b, bass(midi(lo), E8 * 2.8, 0.9), at + 0.004, 0.26 * swell, { wet: 0.03 });
    if (part) { put(b, bass(midi(up), E8 * 1.8, 0.75), at + 3 * E8, 0.18 * swell, { wet: 0.03 }); if (k8 % 2) put(b, bass(next + (midi(lo) > next ? 2 : -2) + (/^(Bb|F)$/.test(CHORDS[(bar + 1) % BARS]) && midi(lo) < next ? 1 : 0), E8 * 0.8, 0.6), at + 5 * E8, 0.11 * swell, { wet: 0.03 }); }
    for (const v of voices.split(' ')) put(b, pad(midi(v), at - 0.25, BAR, open), at - 0.25, 0.085 * swell, { wet: 0.45 });
    if (part % 2) put(b, pad(midi(voices.split(' ')[1]) + 12, at - 0.25, BAR, () => 1500), at - 0.25, 0.022, { wet: 0.7 }); // a little light above
    left.split(' ').forEach((v, k) => {
      if ((part === 0 && k8 < 4 && (k === 1 || k === 4)) || (k8 === 7 && k === 4)) return;
      put(b, piano(midi(v), E8 * 2.4, 0.3), at + (k + 1) * E8 + human(0.008), 0.095 * (k === 2 ? 1.15 : 1) * (1 + human(0.1)), { pan: [-0.5, -0.2, 0.15, 0.45, 0.1][k], wet: 0.25, echo: 0.3 });
    });
    for (const [m, s] of wood[bar]) put(b, block(m), at + s * E8 + human(0.005), 0.075, { pan: 0.5, wet: 0.4, echo: 0.5 });
    if (drums > 0) {
      for (let k = 0; k < 6; k++) for (const half of k === 5 && k8 % 4 === 3 ? [0, 0.5] : [0]) put(b, shaker(k % 3 === 0 ? 0.08 : 0.05), at + (k + half) * E8 - 0.012 + human(0.005), [0.2, 0.085, 0.13, 0.17, 0.085, 0.14][k] * drums * 0.95, { pan: k % 2 ? -0.55 : 0.55, wet: 0.12 });
      put(b, thump(), at, 0.24 * drums, { wet: 0.03 });
      if (k8 % 2) put(b, thump(), at + 5 * E8, 0.1 * drums, { wet: 0.03 });
      put(b, brush(), at + 3 * E8 + human(0.004), 0.15 * drums, { pan: -0.15, wet: 0.3 });
      if (k8 % 4 === 3) put(b, brush(), at + 4.5 * E8 + human(0.004), 0.06 * drums, { pan: 0.2, wet: 0.3 });
    }
  }
  for (const n of timed(low, 0, (bar) => (bar >= 24 ? 0.8 : 0.7))) put(b, poly(n.m, n.len, 0.45, { rise: 0.14, fall: 0.3, close: 1, hold: 0.85 }), n.t, 0.1 * n.v, { pan: -0.3, wet: 0.4 });
  return b;
}
const accent = (b, s) => (s === 0 ? 0.85 : s === 3 ? 0.8 : 0.62) * (b % 8 < 4 ? 0.92 : 1) + human(0.04);
/** Who sings the tune. Each writes into its own place, which is then set as loud beside the band as the others. */
const LEADS = {
  // (B stays where it is written: nothing above an A4)
  synth: (b) => { for (const n of timed(deep, -12, accent)) put(b, poly(n.m, n.len, n.v, { rise: 0.022, fall: 0.2 }), n.t, n.v, { wet: 0.35, echo: 0.22 }); },
  pluck: (b) => { for (const n of timed(deep, -12, accent)) put(b, poly(n.m, Math.min(n.len, 0.5), n.v, { rise: 0.004, fall: 0.28, close: 0.09, tone: 1.5, hold: 0.25 }), n.t, n.v, { wet: 0.35, echo: 0.45 }); },
  tines: (b) => { for (const n of timed(tune, -12, accent)) put(b, tines(n.m, n.len, n.v), n.t, n.v, { wet: 0.32, echo: 0.28 }); },
  clarinet: (b) => line(b, timed(tune, -12, accent), { tone: reed, rise: 0.055, fall: 0.09, glide: 0.012, vibrato: 0.0025, breath: 0.22, amp: 1, pan: 0.1, wet: 0.45, echo: 0.12 }),
  kalimba: (b) => { for (const n of timed(tune, -12, accent)) put(b, kalimba(n.m, n.v), n.t, n.v, { pan: 0.12, wet: 0.38, echo: 0.42 }); },
  // hardly a tune: only its long notes, swelling like a second pad
  quiet: (b) => { for (const n of timed(deep.map((bar) => bar.filter(([, , len]) => len >= 3)), -12, () => 0.7)) put(b, poly(n.m, n.len, 0.5, { rise: 0.28, fall: 0.5, close: 1.2, hold: 0.9 }), n.t, n.v, { wet: 0.7, echo: 0.35 }); },
};
const BESIDE = { synth: -4.5, pluck: -5, tines: -4, clarinet: -4.5, kalimba: -5, quiet: -8 }; // dB against the band

// ---- the room and the echo ---- the loop goes through twice and the second time is kept
function room([inL, inR], t60 = 1.9, dark = 0.24) {
  const len = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((n) => Math.round(n * 1.8)), d = len.map((n) => new Float64Array(n)), lp = new Float64Array(8), g = len.map((n) => 10 ** (-3 * n / (t60 * SR))), o = [new Float64Array(N), new Float64Array(N)];
  let hl = 0, hr = 0;
  for (let i = 0; i < 2 * N; i++) {
    let sum = 0; const j = i % N;
    for (let k = 0; k < 8; k++) { lp[k] += (1 - dark) * (d[k][i % len[k]] - lp[k]); sum += lp[k]; }
    hl += 0.02 * (inL[j] - hl); hr += 0.02 * (inR[j] - hr); // no bass in the room: it gets muddy
    for (let k = 0; k < 8; k++) d[k][i % len[k]] = (k % 2 ? inR[j] - hr : inL[j] - hl) + g[k] * (lp[k] - sum / 4);
    if (i >= N) { o[0][j] = lp[0] - lp[2] + lp[4] - lp[6]; o[1][j] = lp[1] - lp[3] + lp[5] - lp[7]; }
  }
  return o;
}
/** From side to side, two eighths apart, darker each time. */
function echoes([inL, inR], back = 0.42) {
  const D = Math.round(2 * E8 * SR), o = [new Float64Array(N), new Float64Array(N)]; let a = 0, b = 0;
  for (let i = 0; i < 3 * N; i++) { const j = i % N, k = (j - D + N) % N; a += 0.22 * (inL[k] + inR[k] + back * 2 * o[1][k] - a); b += 0.22 * (o[0][k] - b); o[0][j] = 0.5 * a; o[1][j] = b; }
  return o;
}
function mixed(b) { const w = room(b.room), e = echoes(b.echo); return b.dry.map((d, c) => bright(d.map((v, i) => v + 0.4 * w[c][i] + 0.8 * e[c][i]))); }
/** Less around 190 Hz, where the parts pile up, and more above 1.3 kHz: the balance of the app's other tracks. */
function bright(x) {
  const g = Math.tan(Math.PI * 190 / SR), k = 1, high = 1 - Math.exp(-TAU * 1300 / SR), o = new Float64Array(N); let a = 0, b = 0, lp = 0;
  for (let i = 0; i < 2 * N; i++) { const j = i % N, v = (a + g * (x[j] - b)) / (1 + g * (g + k)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; lp += high * (x[j] - lp); if (i >= N) o[j] = x[j] - 0.42 * k * v + 1.1 * (x[j] - lp); }
  return o;
}
/** Loudness of what is heard above 250 Hz, where a tune and a band meet. */
function level(x) { let s = 0; for (const c of x) { let lp = 0; for (let i = 0; i < N; i++) { lp += 0.035 * (c[i] - lp); s += (c[i] - lp) ** 2; } } return 10 * Math.log10(s / (2 * N)); }

const FF = process.env.FFMPEG ?? 'ffmpeg';
function write(x, out) {
  const tmp = `${out}.wav`, pcm = Buffer.alloc(44 + N * 8); let peak = 0;
  for (const c of x) for (let i = 0; i < N; i++) { c[i] = Math.tanh(1.25 * c[i]); peak = Math.max(peak, Math.abs(c[i])); }
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 8, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(3, 20); pcm.writeUInt16LE(2, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 8, 28); pcm.writeUInt16LE(8, 32); pcm.writeUInt16LE(32, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 8, 40);
  for (let i = 0; i < N; i++) { pcm.writeFloatLE(x[0][i] * 0.8 / peak, 44 + i * 8); pcm.writeFloatLE(x[1][i] * 0.8 / peak, 48 + i * 8); }
  writeFileSync(tmp, pcm);
  const said = spawnSync(FF, ['-hide_banner', '-nostats', '-i', tmp, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = JSON.parse(said.slice(said.lastIndexOf('{'), said.lastIndexOf('}') + 1));
  execFileSync(FF, ['-v', 'error', '-y', '-i', tmp, '-af', `volume=${Math.min(-20 - m.input_i, -1.5 - m.input_tp).toFixed(2)}dB`, '-c:a', 'libmp3lame', '-b:a', '112k', out]); // as build.mjs: -20 LUFS
  rmSync(tmp);
  return { peak: +peak.toFixed(2), range: m.input_lra, seam: +Math.max(...x.map((c) => Math.abs(c[0] - c[N - 1]))).toFixed(4), step: +Math.max(...x.map((c) => { let s = 0; for (let i = 1; i < N; i++) s = Math.max(s, Math.abs(c[i] - c[i - 1])); return s; })).toFixed(3) };
}

const [out, ...chosen] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const all = mixed(band()), loud = level(all);
for (const id of chosen.length ? chosen : Object.keys(LEADS)) {
  r = random(17);
  const b = bus(); LEADS[id](b);
  const x = mixed(b), g = 10 ** ((loud + BESIDE[id] - level(x)) / 20);
  console.log(id, write(all.map((c, k) => c.map((v, i) => v + g * x[k][i])), `${out}/six-sides-${id}.mp3`));
}
