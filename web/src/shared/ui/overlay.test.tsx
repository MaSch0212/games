import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Drawer } from './Drawer';
import { Menu, MenuItem, placeMenu } from './Menu';
import { overlayOpen } from './overlay';

/** A button that opens a drawer, in it a button that opens a menu. */
function Both() {
  const [drawer, setDrawer] = createSignal(false), [menu, setMenu] = createSignal(false);
  let a!: HTMLButtonElement, b!: HTMLButtonElement;
  return (
    <div id="app">
      <button ref={a} onClick={() => setDrawer(true)}>A</button>
      <Show when={drawer()}>
        <Drawer label="Tools" onClose={() => setDrawer(false)}>
          <button ref={b} onClick={() => setMenu(!menu())}>B</button><button>last</button>
          <Show when={menu()}><Menu anchor={b} label="Sort" onClose={() => setMenu(false)}><MenuItem onClick={() => {}}>One</MenuItem><MenuItem onClick={() => {}}>Two</MenuItem></Menu></Show>
        </Drawer>
      </Show>
    </div>
  );
}
const button = (name: string) => screen.getByRole('button', { name });
const click = (el: HTMLElement) => { el.focus(); fireEvent.pointerDown(el); fireEvent.click(el); };
const escape = (more = {}) => fireEvent.keyDown(document.activeElement!, { key: 'Escape', ...more });

test('Escape closes only the one on top, and focus goes back', () => {
  render(() => <Both />);
  click(button('A')); click(button('B'));
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'One' }));
  escape();
  expect(screen.queryByRole('menu')).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Tools' })).toBeTruthy();
  expect(document.activeElement).toBe(button('B'));
  escape();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button('A'));
  expect(overlayOpen()).toBe(false);
});

test('a held Escape closes one, not all', () => {
  render(() => <Both />);
  click(button('A')); click(button('B'));
  escape();
  escape({ repeat: true });
  expect(screen.getByRole('dialog', { name: 'Tools' })).toBeTruthy();
});

test('a tap outside closes, a tap on the opener closes and does not open again', () => {
  render(() => <Both />);
  click(button('A')); click(button('B'));
  click(button('B'));
  expect(screen.queryByRole('menu')).toBeNull();
  click(button('B'));
  fireEvent.pointerDown(button('last'));
  expect(screen.queryByRole('menu')).toBeNull();
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('Tab stays inside, and the page behind is out of reach', () => {
  render(() => <Both />);
  click(button('A'));
  expect(document.getElementById('app')!.closest('[inert]')).toBeTruthy();
  button('last').focus();
  fireEvent.keyDown(button('last'), { key: 'Tab' });
  expect(document.activeElement).toBe(button('B'));
  fireEvent.keyDown(button('B'), { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(button('last'));
  escape();
  expect(document.querySelector('[inert]')).toBeNull();
});

test('arrows move through a menu, and a choice closes it', () => {
  const onClose = vi.fn(), one = vi.fn();
  render(() => { const b = document.createElement('button'); return <>{b}<Menu anchor={b} label="Sort" onClose={onClose}><MenuItem onClick={one}>One</MenuItem><MenuItem onClick={() => {}}>Two</MenuItem></Menu></>; });
  const item = (name: string) => screen.getByRole('menuitem', { name });
  fireEvent.keyDown(item('One'), { key: 'ArrowDown' });
  expect(document.activeElement).toBe(item('Two'));
  fireEvent.keyDown(item('Two'), { key: 'ArrowDown' });
  expect(document.activeElement).toBe(item('One'));
  fireEvent.click(item('One'));
  expect([one.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1]);
});

test('a menu finds its place', () => {
  const win = { width: 390, height: 844 };
  expect(placeMenu(new DOMRect(332, 44, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 102, above: false });
  expect(placeMenu(new DOMRect(332, 700, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 388, above: true });
  expect(placeMenu(new DOMRect(4, 44, 46, 46), { width: 250, height: 300 }, win).left).toBe(12);
  expect(placeMenu(new DOMRect(332, 150, 46, 46), { width: 250, height: 340 }, { width: 844, height: 390 }).top).toBe(38); // neither side: pushed inside
});
