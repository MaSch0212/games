// Keeps the list of sounds on /dev/sounds true to the code (docs/audio.md).
import { expect, test } from 'vitest';
import { SFX } from '../audio';
import { placesIn, SOUNDS_USED, type Area } from './sounds-used';

const code = Object.fromEntries(Object.entries(import.meta.glob<string>('../../**/*.{ts,tsx,js}', { query: '?raw', import: 'default', eager: true })).map(([f, s]) => [f.startsWith('../../') ? f.slice(6) : f.replace(/^\.\.\//, 'shared/'), s]));
const places = placesIn(code, SFX);
const areas = (list: { in: Area }[]) => [...new Set(list.map((x) => x.in))].sort();

// (the interface's own are heard everywhere by themselves: uiSoundFor)
test.each(SFX.filter((id) => SOUNDS_USED[id].group !== 'Interface'))('%s is listed for just the games that play it', (id) => {
  expect(areas(SOUNDS_USED[id].uses), 'sounds-used.ts against the code').toEqual(areas(places.filter((p) => p.id === id)));
});

test('every sound the code names exists', () => {
  const known = new Set<string>([...SFX, 'none']), unknown: string[] = [];
  for (const [file, text] of Object.entries(code)) {
    if (/\.test\.|dev\/|^\.\//.test(file)) continue;
    // data-sfx="x", sfx="x", sfx: 'x', sfx('x'), sfx={a() ? 'x' : 'y'} (a name compared with is no sound; a label, 'Soundeffekte', has a capital)
    for (const m of text.matchAll(/\bsfx(?:="([\w-]+)"|: '([a-z][\w-]*)'|\('([\w-]+)'|=\{([^}]*)\})/g)) {
      const names = m[4] === undefined ? [m[1] ?? m[2] ?? m[3]] : [...m[4].replace(/[!=]==? '[\w-]+'/g, '').matchAll(/'([\w-]+)'/g)].map((n) => n[1]);
      for (const n of names) if (!known.has(n)) unknown.push(`${file}: ${n}`);
    }
  }
  expect(unknown).toEqual([]);
});

test('finds the sound in each way the code names one', () => {
  const at = (s: string) => placesIn({ 'hive/x.tsx': s }, SFX).map((p) => p.id);
  expect(at("if (a()) sfx('tip', { rate: 2 });")).toEqual(['tip']);
  expect(at("sfx(playing() ? 'on' : 'off');")).toEqual(['on', 'off']);
  expect(at("<Tool sfx={note() === 'tip' ? 'close' : 'open'} />")).toEqual(['close', 'open']);
  expect(at('<a data-sfx="close">')).toEqual(['close']);
  expect(at("sfx('box-open');")).toEqual(['box-open']);
  expect(at("// sfx('tap')")).toEqual([]);
});
