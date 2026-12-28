// Every text the game asks for is there, in both languages.
import { expect, test } from 'vitest';
import { LABELS } from './core/classify.js';
import { FEATURES } from './core/features.js';
import { COVERS, FIELD, MIXES, ON_BOXES, TRAYS } from './editor/tools';
import { STRINGS } from './strings';

const all = STRINGS as Record<string, Record<string, string>>;
const files = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts', '!./strings.ts', '!./achievements.ts'], { query: '?raw', import: 'default', eager: true });
const sources = Object.values(files);

test('both languages have the same texts', () => {
  expect(Object.keys(all.de!).sort()).toEqual(Object.keys(all.en!).sort());
  for (const k of Object.keys(all.en!)) expect([k, (all.de![k]!.match(/\{\w+\}/g) ?? []).sort()]).toEqual([k, (all.en![k]!.match(/\{\w+\}/g) ?? []).sort()]);
});

test('every text asked for by name is there', () => {
  const asked = new Set(sources.flatMap((s) => [...s.matchAll(/\bt\(\s*'([\w.]+)'[,)]/g), ...s.matchAll(/\bt\([^()']*\? '([\w.]+)' : '[\w.]+'/g), ...s.matchAll(/\bt\([^()']*\? '[\w.]+' : '([\w.]+)'/g)].map((m) => m[1]!)));
  expect(asked.size).toBeGreaterThan(40);
  expect([...asked].filter((k) => !(k in all.en!))).toEqual([]);
});

test('every extra, difficulty and tool has its texts', () => {
  const keys = [...FEATURES.flatMap((f: string) => [`feat.${f}.title`]), ...LABELS.map((l: string) => `label.${l}`), ...MIXES.map((m) => `mix.${m}`), ...TRAYS.flatMap((x) => [`trays.${x}`, `about.trays.${x}`]), ...[...FIELD, ...ON_BOXES, ...COVERS].flatMap((x) => (x === 'erase' ? [`tool.${x}`] : [`tool.${x}`, `about.${x}`]))];
  expect(keys.filter((k) => !(k in all.en!))).toEqual([]);
});
