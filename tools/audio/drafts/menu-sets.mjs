// DRAFT: three directions for the menu sounds, to listen to and choose from (nothing in the app uses them yet).
// All in F major, the key of the menu music; its beat is 0.6 s, so the notes of a run stand a 32nd (0.075 s) or less apart.
// Each set: id -> a list of variants (what is heard all the time has three, so it never repeats exactly).
import { sound, hz, random, strike, contact, bubble, room, finish } from '../synth.mjs';

const three = (make) => [0, 1, 2].map(make);
const one = (x) => [x];

// ---- wood: toy blocks and a small xylophone. A button is heard going down and coming back up. ----
const bar = (ring = 1) => [[1, 1, 0.17 * ring], [3.95, 0.36, 0.08 * ring], [9.3, 0.1, 0.025]];
const block = (out, rnd, t, note, amp = 1, ring = 1) => {
  strike(out, { t, f: hz(note), modes: bar(ring), amp, soft: 0.0007 });
  strike(out, { t, f: hz(note) * 0.42, modes: [[1, 0.35, 0.05]], amp, soft: 0.001 }); // the hollow under the bar
  contact(out, { t, f: 1900, amp: 0.32 * amp, ms: 3, rnd });
};
const wood = () => {
  const r = random(11);
  const make = (len, notes, o = {}) => {
    let x = sound(len);
    for (const [t, note, amp, ring] of notes) block(x, r, t, note, amp, ring);
    if (o.wet) x = room(x, { wet: o.wet, t60: 0.3 });
    return finish(x);
  };
  return {
    tap: three((k) => make(0.2, [[0, 'F5', 1, 0.5 + 0.08 * k], [0.05 + 0.004 * k, 'C6', 0.2, 0.3]])),
    choose: three((k) => make(0.22, [[0, 'C6', 1, 0.75 + 0.1 * k]])),
    on: one(make(0.32, [[0, 'C5', 0.7, 0.7], [0.075, 'F5', 1, 1.1]])),
    off: one(make(0.32, [[0, 'F5', 0.85, 0.7], [0.075, 'C5', 0.9, 0.9]])),
    open: one(make(0.42, [[0, 'F5', 0.55, 0.8], [0.05, 'A5', 0.75, 0.9], [0.1, 'C6', 1, 1.4]], { wet: 0.1 })),
    close: one(make(0.42, [[0, 'C6', 0.8, 0.7], [0.05, 'A5', 0.8, 0.8], [0.1, 'F5', 0.95, 1]], { wet: 0.06 })),
    slide: three((k) => make(0.2, [[0, 'A5', 1, 0.6 + 0.05 * k]])),
    found: one(make(1.2, [[0, 'C5', 0.6, 1], [0.075, 'F5', 0.7, 1], [0.15, 'A5', 0.8, 1.1], [0.225, 'C6', 0.85, 1.3], [0.375, 'F6', 1, 2.6], [0.375, 'A5', 0.6, 2.4], [0.375, 'C6', 0.5, 2.4], [0.45, 'F6', 0.4, 2], [0.525, 'F6', 0.28, 2]], { wet: 0.18 })),
  };
};

// ---- bubbles: soft drops that swell and slip upwards, or sink. ----
const bubbles = () => {
  const drop = (out, t, from, to, o = {}) => bubble(out, { t, from: hz(from), to: hz(to), ...o });
  const make = (len, f, o = {}) => { let x = sound(len); f(x); if (o.wet) x = room(x, { wet: o.wet, t60: 0.32 }); return finish(x, { drive: 1.1 }); };
  return {
    tap: three((k) => make(0.2, (x) => drop(x, 0, 'C5', 'A5', { bend: 0.034 + 0.004 * k, t60: 0.1, attack: 0.003 }))),
    choose: three((k) => make(0.22, (x) => drop(x, 0, 'F5', 'D6', { bend: 0.04 + 0.005 * k, t60: 0.14 }))),
    on: one(make(0.32, (x) => { drop(x, 0, 'A4', 'F5', { bend: 0.045, t60: 0.1, amp: 0.7 }); drop(x, 0.08, 'F5', 'C6', { bend: 0.05, t60: 0.17 }); })),
    off: one(make(0.32, (x) => { drop(x, 0, 'C6', 'F5', { bend: 0.05, t60: 0.1, amp: 0.8 }); drop(x, 0.08, 'F5', 'C5', { bend: 0.06, t60: 0.16 }); })),
    open: one(make(0.45, (x) => { drop(x, 0, 'F4', 'C6', { bend: 0.15, attack: 0.05, hold: 0.07, t60: 0.16, wobble: [26, 0.012] }); drop(x, 0.17, 'C6', 'F6', { bend: 0.03, t60: 0.13, amp: 0.4 }); }, { wet: 0.12 })),
    close: one(make(0.42, (x) => { drop(x, 0, 'C6', 'F4', { bend: 0.16, attack: 0.012, hold: 0.09, t60: 0.13, wobble: [26, 0.012] }); drop(x, 0.165, 'A4', 'F5', { bend: 0.03, t60: 0.09, amp: 0.4 }); }, { wet: 0.08 })),
    slide: three((k) => make(0.2, (x) => drop(x, 0, 'F5', 'A5', { bend: 0.03 + 0.003 * k, t60: 0.11 }))),
    found: one(make(1.2, (x) => {
      [['C5', 'F5'], ['F5', 'A5'], ['A5', 'C6'], ['C6', 'D6']].forEach(([a, b], k) => drop(x, k * 0.075, a, b, { bend: 0.035, t60: 0.17, amp: 0.65 + 0.08 * k }));
      drop(x, 0.33, 'C6', 'F6', { bend: 0.05, hold: 0.05, t60: 0.55, wobble: [6, 0.006] });
      drop(x, 0.33, 'F5', 'A5', { bend: 0.05, hold: 0.05, t60: 0.5, amp: 0.5 });
      drop(x, 0.6, 'F6', 'C7', { bend: 0.025, t60: 0.12, amp: 0.22 });
    }, { wet: 0.2 })),
  };
};

// ---- box: the tines of a music box or thumb piano, warm rather than icy, with a little room. ----
const tine = (ring) => [[1, 1, 0.42 * ring], [2.002, 0.16, 0.25 * ring], [5.41, 0.17, 0.1 * ring], [8.9, 0.05, 0.03]];
const box = () => {
  const r = random(23);
  const make = (len, notes, o = {}) => {
    let x = sound(len);
    for (const [t, note, amp, ring = 1] of notes) {
      strike(x, { t, f: hz(note), modes: tine(ring), amp, soft: 0.0011 });
      strike(x, { t, f: hz(note) * 1.0023, modes: [[1, 0.3, 0.42 * ring]], amp, soft: 0.002 }); // a second tine nearly in tune: it shimmers
      contact(x, { t, f: 2400, amp: 0.1 * amp, ms: 2.5, rnd: r });
    }
    if (o.wet) x = room(x, { wet: o.wet, t60: o.t60 ?? 0.4 });
    return finish(x);
  };
  return {
    tap: three((k) => make(0.2, [[0, 'C6', 1, 0.26 + 0.03 * k]])),
    choose: three((k) => make(0.26, [[0, 'F6', 1, 0.42 + 0.05 * k]])),
    on: one(make(0.45, [[0, 'C6', 0.65, 0.4], [0.075, 'F6', 1, 0.8]], { wet: 0.08 })),
    off: one(make(0.45, [[0, 'F6', 0.75, 0.4], [0.075, 'C6', 1, 0.7]], { wet: 0.08 })),
    open: one(make(0.6, [[0, 'F5', 0.7, 0.8], [0.038, 'C6', 0.75, 0.8], [0.076, 'F6', 0.85, 0.9], [0.114, 'A6', 0.8, 1]], { wet: 0.16 })),
    close: one(make(0.55, [[0, 'A6', 0.6, 0.5], [0.038, 'F6', 0.75, 0.6], [0.076, 'C6', 0.85, 0.7], [0.114, 'F5', 1, 0.8]], { wet: 0.12 })),
    slide: three((k) => make(0.22, [[0, 'A5', 1, 0.36 + 0.03 * k]])),
    found: one(make(1.6, [[0, 'C6', 0.7], [0.075, 'F6', 0.75], [0.15, 'A6', 0.8], [0.3, 'C7', 0.8, 1.8], [0.3, 'F5', 0.7, 2.4], [0.3, 'A5', 0.5, 2.2], [0.45, 'A6', 0.4, 1.6], [0.525, 'F6', 0.45, 2.2]], { wet: 0.22, t60: 0.7 })),
  };
};

export const SETS = { wood: wood(), bubbles: bubbles(), box: box() };
