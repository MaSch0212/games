import { render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Menu, MenuItem, placeMenu, veilAround } from './Menu';

const at = (left: number) => { const b = document.createElement('button'); b.getBoundingClientRect = () => new DOMRect(left, 300, 60, 40); return b; };

test('an open menu goes along when another layout puts its button elsewhere', async () => {
  const [anchor, setAnchor] = createSignal(at(100));
  render(() => <Menu anchor={anchor()} label="More" onClose={() => {}}><MenuItem>One</MenuItem></Menu>);
  const menu = document.querySelector<HTMLElement>('.ui-menu')!;
  await vi.waitFor(() => expect(menu.style.left).toBe('160px'));
  setAnchor(at(500));
  await vi.waitFor(() => expect(menu.style.left).toBe('560px'));
});

test('without room below and above it goes beside its button, never over it', () => {
  const win = { width: 844, height: 390 }, menu = { width: 210, height: 230 };
  expect(placeMenu(new DOMRect(766, 200, 66, 58), menu, win)).toEqual({ left: 544, top: 114, side: 'left' });
  expect(placeMenu(new DOMRect(12, 200, 66, 58), menu, win)).toEqual({ left: 90, top: 114, side: 'right' });
  expect(placeMenu(new DOMRect(766, 300, 66, 58), menu, win).side).toBe('above');
  expect(placeMenu(new DOMRect(766, 12, 66, 58), menu, win).side).toBe('below');
});

test('a wide one can begin where its button does, moved left only as far as the window needs', () => {
  const win = { width: 1440, height: 900 }, menu = { width: 720, height: 500 };
  expect(placeMenu(new DOMRect(600, 20, 130, 48), menu, win, 600).left).toBe(600);
  expect(placeMenu(new DOMRect(900, 20, 130, 48), menu, win, 900).left).toBe(708);
  expect(placeMenu(new DOMRect(900, 20, 130, 48), menu, win).left).toBe(310);
});

test('the veil leaves the button out, with its corners and the edge below it', () => {
  const win = { width: 390, height: 844 };
  expect(veilAround(new DOMRect(332, 10, 46, 46), 46, win)).toBe('path(evenodd, "M0 0H390V844H0Z M355 10h0a23 23 0 0 1 23 23v4a23 23 0 0 1 -23 23h0a23 23 0 0 1 -23 -23v-4a23 23 0 0 1 23 -23Z")');
  render(() => <Menu anchor={at(100)} label="More" veil={false} onClose={() => {}}><MenuItem>One</MenuItem></Menu>);
  expect(document.querySelector<HTMLElement>('.ui-menu-veil')!.style.clipPath).toBe('');
});
