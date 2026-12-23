import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { addDays } from '../../crates/core/dates.js';
import { WeekPicker } from './WeekPicker';

const weeks = (n: number) => Array.from({ length: n }, (_, i) => ({ monday: addDays('2026-12-21', -7 * i), solved: i % 8, onTime: 0 }));
const items = () => screen.getAllByRole('menuitemradio');
const place = () => document.activeElement!.getAttribute('aria-posinset');
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
function open(n: number) {
  const onPick = vi.fn();
  render(() => <WeekPicker weeks={weeks(n)} value="2026-12-21" year="2026" onPick={onPick} />);
  fireEvent.click(document.querySelector('.ui-weeks-now')!);
  return onPick;
}

test('of many weeks only those near the ones in view are drawn, and each tells its place among all', () => {
  open(500);
  expect(items().length).toBeLessThan(40);
  expect(items()[0].getAttribute('aria-setsize')).toBe('500');
  const room = document.querySelector('.ui-menu-in')!;
  room.scrollTop = 60 * 250;
  fireEvent.scroll(room);
  expect(items().length).toBeLessThan(40);
  expect(items().some((x) => x.getAttribute('aria-posinset') === '252')).toBe(true);
});

test('the keys reach every week, around the ends', () => {
  const onPick = open(500);
  expect(place()).toBe('1');
  press('ArrowUp'); expect(place()).toBe('500');
  press('ArrowDown'); expect(place()).toBe('1');
  press('End'); expect(place()).toBe('500');
  press('ArrowUp'); expect(place()).toBe('499');
  // scrolled away from the one with the focus: it keeps it
  const room = document.querySelector('.ui-menu-in')!;
  room.scrollTop = 0; fireEvent.scroll(room);
  expect(place()).toBe('499');
  press('Home');
  for (let i = 0; i < 60; i++) press('ArrowDown');
  expect(place()).toBe('61');
  fireEvent.click(document.activeElement!);
  expect(onPick).toHaveBeenCalledWith(addDays('2026-12-21', -7 * 60));
});
