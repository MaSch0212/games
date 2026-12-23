import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { localToday } from '../crates/state/daily';
import { noteServerTime, realNow } from './clock';
import { now } from './holiday';

const answer = (at: Date | null) => new Response('{}', at ? { headers: { Date: at.toUTCString() } } : undefined);

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 23, 12)); });
afterEach(() => { noteServerTime(answer(new Date())); vi.useRealTimers(); });

test('a clock that is a day behind is put right by the server, for the holidays and the daily challenges', () => {
  noteServerTime(answer(new Date(2026, 11, 24, 12)));
  expect(localToday()).toBe('2026-12-24');
  expect(localToday(now())).toBe('2026-12-24');
  expect(realNow().getDate()).toBe(24);
});

test('a few seconds, and an answer without a time, change nothing', () => {
  noteServerTime(answer(new Date(2026, 11, 23, 12, 0, 40)));
  expect(realNow().getTime()).toBe(Date.now());
  noteServerTime(answer(null));
  expect(realNow().getTime()).toBe(Date.now());
});

test('a clock set right again is no longer corrected', () => {
  noteServerTime(answer(new Date(2026, 11, 20, 12)));
  expect(localToday()).toBe('2026-12-20');
  vi.setSystemTime(new Date(2026, 11, 20, 12));
  noteServerTime(answer(new Date(2026, 11, 20, 12)));
  expect(realNow().getTime()).toBe(Date.now());
  expect(localToday()).toBe('2026-12-20');
});
