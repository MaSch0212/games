import { expect, test } from 'vitest';
import { check, knownCheck, stored } from './checker';

const level = { rows: ['*.*.*.*.', '*.*.*.*.', '*.*.*.*.', '*.*.*.*.'], colors: 4, seed: 3, goals: { points: 200 } };

test('a level is checked once (here without a worker), and what is kept is ready to be shared', async () => {
  expect(knownCheck(level)).toBeUndefined();
  const r = (await check(level))!;
  expect(r.status).toBe('ok');
  expect(knownCheck({ ...level, turn: false, frost: undefined })).toBe(r);
  expect(knownCheck({ ...level, turn: true })).toBeUndefined();
  expect(stored(r)).toMatchObject({ status: 'ok', solution: expect.any(Array) });
});

test('why a level is invalid is not kept with it', () => expect(stored({ status: 'invalid', errors: ['goal'] })).toEqual({ status: 'invalid' }));
