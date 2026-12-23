import { afterEach, expect, test } from 'vitest';
import { layout, layoutFor, playLayoutFor, watchLayout } from './layout';

const was = [innerWidth, innerHeight];
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
afterEach(() => size(was[0], was[1]));

test.each([
  [390, 844, 'phone'], [360, 640, 'phone'], [599, 900, 'phone'], [844, 390, 'phone-side'], [932, 430, 'phone-side'], [1400, 480, 'phone-side'],
  [600, 900, 'tablet'], [820, 1180, 'tablet'], [999, 700, 'tablet'], [1000, 700, 'tablet-side'], [1180, 820, 'tablet-side'], [1280, 720, 'desktop'], [1440, 900, 'desktop'],
] as const)('%i x %i is %s', (w, h, l) => expect(layoutFor(w, h)).toBe(l));

test('a play area: by touch never the desktop, by mouse the desktop where it fits', () => {
  expect(playLayoutFor(1440, 900, true)).toBe('tablet-side');
  expect(playLayoutFor(1366, 1500, true)).toBe('tablet');
  expect(playLayoutFor(1024, 1366, true)).toBe('tablet');
  expect(playLayoutFor(1100, 800, false)).toBe('desktop');
  expect(playLayoutFor(820, 1180, false)).toBe('tablet');
  expect(playLayoutFor(844, 390, false)).toBe('phone-side');
});

test('turning the device changes the signal and the mark on <html>', () => {
  size(390, 844);
  watchLayout();
  expect([layout(), document.documentElement.dataset.layout]).toEqual(['phone', 'phone']);
  size(844, 390);
  expect([layout(), document.documentElement.dataset.layout, document.documentElement.dataset.play]).toEqual(['phone-side', 'phone-side', 'phone-side']);
});
