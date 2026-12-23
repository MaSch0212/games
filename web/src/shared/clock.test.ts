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

test('an answer that arrives long after it was sent (the phone slept meanwhile) tells an old time: it is not taken', () => {
  const asked = Date.now(), res = answer(new Date());
  vi.setSystemTime(new Date(2026, 11, 24, 7, 30));
  noteServerTime(res, asked);
  expect(localToday()).toBe('2026-12-24');
});

test('a clock set by hand to the right time under a wrong time zone is left alone', () => {
  noteServerTime(answer(new Date(2026, 11, 24, 1)));
  expect(realNow().getTime()).toBe(Date.now());
  noteServerTime(answer(new Date(2026, 11, 24, 1, 5)));
  expect(localToday()).toBe('2026-12-24');
});

test('a clock set right again is no longer corrected', () => {
  noteServerTime(answer(new Date(2026, 11, 20, 12)));
  expect(localToday()).toBe('2026-12-20');
  vi.setSystemTime(new Date(2026, 11, 20, 12));
  noteServerTime(answer(new Date(2026, 11, 20, 12)));
  expect(realNow().getTime()).toBe(Date.now());
  expect(localToday()).toBe('2026-12-20');
});
