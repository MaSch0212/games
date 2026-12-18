import { expect, test } from 'vitest';
import { checkLevel, editorDef, levelErrors, MAX_ROWS } from './check.js';
import { cellChar, charCell, KEY, LOCK, FLY } from './engine.js';

test('levelErrors finds an empty board, floating bubbles, a lock without its key and a board too tall', () => {
  expect(levelErrors(['...........'])).toContain('empty');
  expect(levelErrors(['11.........', '..........', '..22.......'])).toContain('floating');
  expect(levelErrors([cellChar(LOCK + 1) + '1.........'])).toContain('lock');
  expect(levelErrors([cellChar(LOCK + 1) + cellChar(KEY + 1) + '.........'])).toEqual([]);
  expect(levelErrors(Array.from({ length: MAX_ROWS + 1 }, (_, r) => '1'.repeat(r & 1 ? 10 : 11)))).toContain('tall');
});

test('a level with fireflies gets their goal, and the power meter only when asked for', () => {
  const fly = editorDef({ rows: ['1' + cellChar(FLY + 2) + '.........'], seed: 1, powers: true });
  expect(fly.goal).toBe('fireflies');
  expect(fly.powers).toBe(true);
  expect(editorDef({ rows: ['11.........'], seed: 1, powers: false })).not.toHaveProperty('powers');
  expect(charCell(cellChar(FLY + 2))).toBe(FLY + 2);
});

test('checkLevel judges a small level: par, a shot limit above it, rising star lines and a difficulty', () => {
  const r = checkLevel({ rows: ['11223344556', '1122334455', '..2.33.4...'], seed: 7, powers: false });
  expect(r.status).toBe('ok');
  if (r.status !== 'ok') return;
  expect(r.shots).toBeGreaterThanOrEqual(r.par);
  expect(r.stars[0]).toBeLessThan(r.stars[1]);
  expect(r.stars[1]).toBeLessThan(r.stars[2]);
  expect(r.tier).toBeGreaterThanOrEqual(1);
  expect(checkLevel({ rows: ['...........'], seed: 7, powers: false })).toMatchObject({ status: 'invalid', errors: ['empty'] });
});
