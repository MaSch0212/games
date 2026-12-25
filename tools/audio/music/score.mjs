// Reads a score without playing it: its parts, levels and length, and what is wrong with it. Strudel's functions are
// stand-ins here that take anything; only piece() looks at what it is given.
import { readFileSync } from 'node:fs';
import { TRACKS } from './tracks.mjs';

const read = (name) => readFileSync(new URL(`./scores/${name}.js`, import.meta.url), 'utf8');
/** The whole text Strudel gets for a track. */
export const textOf = (track) => `const MODE = ${TRACKS[track][1]}\n${read('lib')}\n${read(TRACKS[track][0])}`;

const anything = () => { const p = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : p), apply: () => p }); return p; };
for (const k of ['mul', 'add', 'range']) String.prototype[k] = anything; // "0 1".mul(…) is Strudel's own way to write
const STAND_INS = ['samples', 'rand', 'sine', 'saw', 'note', 'velocity', 's', 'stack', 'slowcat', 'postgain'];

/** { parts, levels, cps, bars, problems } of a track. problems: what does not add up, and tune notes that rub a chord. */
export function readScore(track) {
  const lib = read('lib'), src = read(TRACKS[track][0]), problems = [], rubs = new Set();
  const say = (...a) => problems.push(a.join(' '));
  const { midi, CHORDS } = new Function(lib.slice(lib.indexOf('const midi ='), lib.indexOf('const piece =')) + '\nreturn { midi, CHORDS }')();
  const shared = [...lib.matchAll(/^const (\w+) =/gm)].map((m) => m[1]).filter((n) => !['midi', 'CHORDS', 'piece'].includes(n));
  let sections = 0;

  const piece = ({ form, progs, tunes = {}, unit = 8 }) => {
    const names = form.split(' '), n = sections = names.length;
    const levels = (l, what) => { if (l.length !== n) say(`${what}: ${l.length} levels for ${n} sections`); };
    const chords = names.flatMap((k) => {
      const c = (progs[k] ?? '').split(' ');
      if (c.length !== 8) say(`progs.${k}: ${c.length} chords, not 8`);
      for (const x of c) if (!CHORDS[x]) say(`progs.${k}: no chord ${x}`);
      return c;
    });
    for (const [k, t] of Object.entries(tunes)) {
      const bars = t.split('|');
      if (bars.length !== 8) say(`tune ${k}: ${bars.length} bars, not 8`);
      bars.forEach((b, i) => { const sum = b.trim().split(/\s+/).reduce((a, x) => a + Number(x.split(':')[1]), 0); if (sum !== unit) say(`tune ${k}, bar ${i + 1}: ${sum} eighths, not ${unit}`); });
    }
    if (problems.length) return { eachBar: anything, per: anything, pulse: anything, chords: anything, bass: anything, sing: anything };
    return {
      eachBar(f) { for (let i = 0; i < 8 * n; i++) { const r = f(CHORDS[chords[i]], i >> 3, i % 8); if (typeof r === 'string' && /undefined|NaN/.test(r)) say(`bar ${i + 1}: ${r}`); } return anything(); },
      per(l) { levels(l, 'per'); return anything(); },
      chords(l) { levels(l, 'chords'); return anything(); },
      bass(_, l) { levels(l, 'bass'); return anything(); },
      pulse(orders, l) { levels(l, 'pulse'); for (const o of orders) if (![6, 12, 16].includes(o.split(' ').length)) say(`pulse of ${o.split(' ').length}: ${o}`); return anything(); },
      sing(plan) {
        const p = plan.split(' ');
        levels(p, 'sing');
        p.forEach((x, s) => {
          const name = x.match(/^(-|\w+)/)[1];
          if (name === '-') return;
          if (!tunes[name]) { say(`sing: no tune ${name}`); return; }
          tunes[name].split('|').forEach((b, i) => {
            for (const y of b.trim().split(/\s+/)) {
              const [q, d] = y.split(':');
              if (q === '-' || Number(d) < 2) continue; // short notes may pass through anything
              for (const c of CHORDS[chords[s * 8 + i]]) if ((((midi(q) - c) % 12) + 12) % 12 === 1) rubs.add(`tune ${name}, bar ${i + 1}: ${y} is a semitone over a note of ${chords[s * 8 + i]}`);
            }
          });
        });
        return anything();
      },
    };
  };
  const free = [...STAND_INS, ...shared].filter((x) => !new RegExp(`const ${x}\\b`).test(src));
  const got = new Function('MODE', 'piece', 'midi', ...free, `${src}\nreturn { stems, levels, CPS, BARS }`)(TRACKS[track][1], piece, midi, ...free.map(anything));
  const parts = Object.keys(got.stems);
  if (!problems.length && got.BARS !== 8 * sections) say(`BARS is ${got.BARS}, the form has ${8 * sections}`);
  for (const x of parts) if (!(got.levels[x] < 0)) say(`no level for ${x}`);
  return { parts, levels: got.levels, cps: got.CPS, bars: got.BARS, problems: [...problems, ...rubs] };
}
