// A small sound workshop: effects made from scratch, as numbers, with nothing recorded and nothing downloaded.
// Struck things are sums of decaying partials (as a bar, a tine or a block rings), bubbles are sines whose pitch rises
// as the bubble does. A sound is a Float64Array at SR; the functions here add to one. No dependencies.
export const SR = 44100;
export const sound = (seconds) => new Float64Array(Math.round(seconds * SR));

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The frequency of a note: hz('A4') = 440, hz('Bb5'), hz('F#4'). */
export function hz(name) {
  const [, l, acc, oct] = /^([A-G])([#b]?)(\d)$/.exec(name);
  return 440 * 2 ** ((STEP[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12 * (Number(oct) - 4) - 9) / 12);
}
/** The same random numbers every time, so a build gives the same files. */
export function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Something struck. modes: [ratio to f, level, seconds to -60 dB]; soft: how long the mallet takes to let go (s). */
export function strike(out, { t = 0, f, modes, amp = 1, soft = 0.0008 }) {
  const from = Math.round(t * SR);
  for (const [ratio, level, t60] of modes) {
    const w = 2 * Math.PI * f * ratio / SR, k = Math.log(1000) / (t60 * SR);
    if (f * ratio > SR * 0.4) continue;
    for (let i = 0, n = Math.min(out.length - from, Math.round(t60 * 1.3 * SR)); i < n; i++) {
      out[from + i] += amp * level * Math.sin(w * i) * Math.exp(-k * i) * (1 - Math.exp(-i / (soft * SR)));
    }
  }
}

/** The moment of contact: a few ms of noise around f, as felt or wood gives it. */
export function contact(out, { t = 0, f, amp = 0.2, ms = 5, q = 1.2, rnd }) {
  const from = Math.round(t * SR), w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0, n = Math.min(out.length - from, Math.round(ms * 0.006 * SR)); i < n; i++) {
    const x = (rnd() * 2 - 1) * Math.exp(-i / (ms * 0.001 * SR));
    const y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[from + i] += amp * y * 3;
  }
}

/**
 * A tone that glides from one pitch to another: a bubble. bend: seconds the pitch takes; attack and t60 its loudness;
 * round: level of the octave above, which gives it a skin; wobble: [Hz, share of the pitch].
 */
export function bubble(out, { t = 0, from: f0, to: f1, bend = 0.04, attack = 0.004, hold = 0, t60 = 0.12, amp = 1, round = 0.12, wobble }) {
  const from = Math.round(t * SR);
  const k = Math.log(1000) / t60;
  let ph = 0;
  for (let i = 0, n = Math.min(out.length - from, Math.round((attack + hold + t60 * 1.3) * SR)); i < n; i++) {
    const s = i / SR, u = Math.min(1, s / bend), e = u * u * (3 - 2 * u);
    let f = f0 * (f1 / f0) ** e;
    if (wobble) f *= 1 + wobble[1] * Math.sin(2 * Math.PI * wobble[0] * s) * Math.min(1, s / 0.05);
    ph += 2 * Math.PI * f / SR;
    const env = s < attack ? 0.5 - 0.5 * Math.cos(Math.PI * s / attack) : Math.exp(-k * Math.max(0, s - attack - hold));
    out[from + i] += amp * env * (Math.sin(ph) + round * Math.sin(2 * ph) + round * 0.25 * Math.sin(3 * ph));
  }
}

/**
 * Air: noise heard through a hollow whose size changes, from one pitch to another. q: how clearly the pitch is heard (2 a
 * rush, 8 a breath, 20 a whistle). It never repeats itself and wavers a little, which a gliding tone alone does not:
 * that sounds like a machine.
 */
export function air(out, { t = 0, from: f0, to: f1, bend = 0.1, q = 6, attack = 0.005, hold = 0, t60 = 0.1, amp = 1, rnd }) {
  const from = Math.round(t * SR), k = 1 / q, fall = Math.log(1000) / t60;
  let a = 0, b = 0, stray = 0;
  for (let i = 0, n = Math.min(out.length - from, Math.round((attack + hold + t60 * 1.3) * SR)); i < n; i++) {
    const s = i / SR, u = Math.min(1, s / bend);
    stray += (rnd() - 0.5) * 0.004 - stray * 0.002;
    const f = f0 * (f1 / f0) ** (u * u * (3 - 2 * u)) * (1 + stray), g = Math.tan(Math.PI * f / SR);
    const x = rnd() * 2 - 1, v = (a + g * (x - b)) / (1 + g * (g + k)), w = b + g * v;
    a = 2 * v - a; b = 2 * w - b;
    const env = s < attack ? 0.5 - 0.5 * Math.cos(Math.PI * s / attack) : Math.exp(-fall * Math.max(0, s - attack - hold));
    out[from + i] += amp * env * k * v * 0.6 * Math.sqrt(q * SR / (Math.PI * f)); // as loud for every width
  }
}

/** A small warm room around the sound (four damped delays that feed each other). */
export function room(x, { wet = 0.15, t60 = 0.35, dark = 0.45 } = {}) {
  const len = [1031, 1327, 1523, 1871], lines = len.map((n) => new Float64Array(n)), low = [0, 0, 0, 0];
  const g = len.map((n) => 10 ** (-3 * n / (t60 * SR)));
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = lines.map((l, k) => (low[k] += (1 - dark) * (l[i % len[k]] - low[k])));
    const half = (v[0] + v[1] + v[2] + v[3]) / 2;
    for (let k = 0; k < 4; k++) lines[k][i % len[k]] = x[i] + g[k] * (v[k] - half);
    out[i] = x[i] + wet * (v[0] - v[1] + v[2] - v[3]);
  }
  return out;
}

/** Takes the edge off the top, evens out the peaks and ends in silence. */
export function finish(x, { top = 7000, drive = 0.8 } = {}) {
  const a = 1 - Math.exp(-2 * Math.PI * top / SR);
  let peak = 1e-9, y = 0, z = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const out = new Float64Array(x.length), tail = Math.round(0.012 * SR);
  for (let i = 0; i < x.length; i++) {
    y += a * (x[i] / peak - y); z += a * (y - z);
    out[i] = 0.7 * Math.tanh(drive * z) / Math.tanh(drive) * Math.min(1, (x.length - 1 - i) / tail);
  }
  return out;
}

/** The sound as a 32-bit float WAV file. */
export function wav(x) {
  const b = Buffer.alloc(44 + x.length * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(32, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 4, 40);
  for (let i = 0; i < x.length; i++) b.writeFloatLE(x[i], 44 + i * 4);
  return b;
}
