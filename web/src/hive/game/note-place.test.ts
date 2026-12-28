import { expect, test } from 'vitest';
import { noteWidth, type Place, placeFound, placeNote } from './note-place';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
const phone = { layout: 'phone' as const, win: { width: 390, height: 844 }, room: { top: 60, right: 0, bottom: 74, left: 0 }, sign: box(10, 700, 110, 48) };

test('a phone: beside the honey sign, growing upwards; at the top when its cell is there', () => {
  expect(noteWidth(phone)).toBe(248);
  expect(placeNote(phone, () => 150, [box(200, 300, 50, 50)])).toMatchObject({ left: 130, top: 598 });
  expect(placeNote(phone, () => 150, [box(200, 620, 50, 50)])).toMatchObject({ left: 130, top: 68 });
  expect(placeNote(phone, () => 150, [box(200, 620, 50, 50), box(200, 100, 50, 50)])).toMatchObject({ left: 130, top: 598 }); // covered either way
});

test('a phone: too long for beside the sign, across the whole width at the top', () => {
  const height = (width: number) => (width > 300 ? 230 : 330), clue = [box(160, 350, 70, 90)];
  expect(placeNote(phone, height, clue)).toEqual({ left: 12, top: 68, width: 366 });
  expect(placeNote(phone, height, [box(160, 250, 70, 90), box(160, 430, 70, 20)])).toEqual({ left: 12, top: 460, width: 366 }); // or above the sign
});

test('left-handed: the sign is on the right, the note on its other side', () => {
  const left = { ...phone, sign: box(270, 700, 110, 48) };
  expect(noteWidth(left)).toBe(248);
  expect(placeNote(left, () => 150, [])).toMatchObject({ left: 12, top: 598 });
});

test('a phone on its side: between the columns, at the top or at the bottom', () => {
  const side = { layout: 'phone-side' as const, win: { width: 844, height: 390 }, room: { top: 0, right: 78, bottom: 0, left: 156 }, sign: box(12, 318, 118, 50) };
  expect(noteWidth(side)).toBe(586);
  expect(placeNote(side, () => 90, [])).toMatchObject({ left: 168, top: 8 });
  expect(placeNote(side, () => 90, [box(300, 40, 40, 40)])).toMatchObject({ left: 168, top: 292 });
});

test('a desktop: right of the comb; lower down when its cell is there', () => {
  const desk = { layout: 'desktop' as const, win: { width: 1440, height: 900 }, room: { top: 88, right: 0, bottom: 0, left: 0 }, sign: box(8, 590, 200, 90) };
  expect(noteWidth(desk)).toBe(330);
  expect(placeNote(desk, () => 160, [])).toMatchObject({ left: 1086, top: 292 });
  expect(placeNote(desk, () => 160, [box(1100, 300, 90, 90)])).toMatchObject({ left: 1086, top: 716 });
});

test('every spot covers its cell: the one that covers least of it', () => {
  const height = (width: number) => (width > 300 ? 230 : 330);
  expect(placeNote(phone, height, [box(160, 100, 70, 40), box(160, 430, 70, 240)])).toEqual({ left: 130, top: 68, width: 248 });
});

test('all honey found: the card stands at the top, or where it covers fewer of the caps left', () => {
  expect(placeFound(phone, 70, 366, [])).toBe(68);
  expect(placeFound(phone, 70, 366, [box(160, 80, 40, 40)])).toBe(620); // over the sign
  expect(placeFound(phone, 70, 366, [box(160, 80, 40, 40), box(160, 640, 40, 40), box(200, 640, 40, 40)])).toBe(68);
});

test('a desktop with the Honey/Empty switch at the right edge: the note stands left of it', () => {
  const p: Place = { layout: 'desktop', win: { width: 1368, height: 800 }, room: { top: 88, right: 110, bottom: 0, left: 0 }, sign: { left: 5, top: 520, right: 172, bottom: 604 } };
  const { left, width } = placeNote(p, () => 180, []);
  expect(left + width).toBeLessThanOrEqual(1368 - 110);
});
