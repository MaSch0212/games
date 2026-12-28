import { expect, test } from 'vitest';
import { roomOf } from './room';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

test('upright: what stands at the top and at the bottom', () => {
  const boxes = [box(12, 8, 46, 46), box(70, 12, 90, 40), box(230, 10, 148, 46), box(12, 770, 66, 58), box(131, 772, 128, 56), box(312, 770, 66, 58)];
  expect(roomOf(boxes, { width: 390, height: 844 }, 'phone')).toEqual({ top: 56, right: 0, bottom: 74, left: 0 });
});

test('on its side: the columns left and right of it', () => {
  const boxes = [box(12, 8, 46, 46), box(66, 10, 90, 40), box(12, 60, 100, 80), box(766, 8, 66, 58), box(772, 130, 60, 122), box(766, 316, 66, 58)];
  expect(roomOf(boxes, { width: 844, height: 390 }, 'phone-side')).toEqual({ top: 0, right: 78, bottom: 0, left: 156 });
});

test('a desktop: a switch at the edge takes from the side, a wide window has more there', () => {
  expect(roomOf([box(36, 22, 90, 44), box(1322, 706, 82, 166)], { width: 1440, height: 900 }, 'desktop')).toEqual({ top: 88, right: 118, bottom: 0, left: 0 });
  expect(roomOf([box(36, 706, 82, 166)], { width: 1440, height: 900 }, 'desktop')).toEqual({ top: 88, right: 0, bottom: 0, left: 118 });
});

test('a desktop: below the bar, and what is not there does not count', () => {
  expect(roomOf([box(36, 22, 90, 44), box(0, 0, 0, 0)], { width: 1440, height: 900 }, 'desktop')).toEqual({ top: 88, right: 0, bottom: 0, left: 0 });
});
