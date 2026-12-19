import { expect, test } from 'vitest';
import { compareVersions, localDate, releasedAfter } from './versions';

test('compares versions part by part, as numbers', () => {
  expect(compareVersions('1.10.0', '1.9.2')).toBeGreaterThan(0);
  expect(compareVersions('1.6.0', '1.6.0')).toBe(0);
  expect(compareVersions('1.6', '1.6.1')).toBeLessThan(0);
  expect(compareVersions('2.0.0', '10.0.0')).toBeLessThan(0);
});

test('an announcement is dated by the first start of the first version after the one it was written for', () => {
  const list = [
    { version: '1.6.0', firstStarted: '2026-12-10T08:00:00Z' },
    { version: '1.8.0', firstStarted: '2026-12-30T08:00:00Z' },
    { version: '1.7.0', firstStarted: '2026-12-20T22:30:00Z' },
  ];
  expect(releasedAfter('1.6.0', list)).toBe('2026-12-20T22:30:00Z');
  expect(releasedAfter('1.7.0', list)).toBe('2026-12-30T08:00:00Z');
  // not out yet on this server (or a server that skipped straight to a later version: that one's day)
  expect(releasedAfter('1.8.0', list)).toBeNull();
  expect(releasedAfter('1.5.0', [list[1]])).toBe('2026-12-30T08:00:00Z');
});

test('the date is the player\'s own day: a start late in the evening in UTC is the next day further east', () => {
  const iso = '2026-12-20T23:30:00Z';
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const day = new Date(iso).toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD in the local zone
  expect(localDate(iso, 'en')).toContain(String(Number(day.slice(8, 10))));
  expect(localDate(iso, 'de')).toMatch(/Dezember 2026/);
});
