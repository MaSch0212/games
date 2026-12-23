import { render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Menu, MenuItem, placeMenu } from './Menu';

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
