import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { expect, onTestFinished, test, vi } from 'vitest';
import { Drawer } from './Drawer';
import { Menu, MenuItem, placeMenu } from './Menu';
import menuCss from './menu.css?raw';
import veilCss from './veil.css?raw';
import dialogCss from './dialog.css?raw';
import drawerCss from './drawer.css?raw';
import baseCss from './base.css?raw';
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
  click(document.querySelector<HTMLElement>('.ui-menu-veil')!); // over everything else, so nothing below is hit
  expect(screen.queryByRole('menu')).toBeNull();
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('Tab stays inside, and the page behind is out of reach', () => {
  render(() => <Both />);
  click(button('A'));
  expect(document.getElementById('app')!.closest('[inert]')).toBeTruthy();
  button('last').focus();
  fireEvent.keyDown(button('last'), { key: 'Tab' });
  expect(document.activeElement).toBe(button('Close'));
  fireEvent.keyDown(button('Close'), { key: 'Tab', shiftKey: true });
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
  expect(placeMenu(new DOMRect(332, 44, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 102, side: 'below' });
  expect(placeMenu(new DOMRect(332, 700, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 388, side: 'above' });
  expect(placeMenu(new DOMRect(4, 44, 46, 46), { width: 250, height: 300 }, win).left).toBe(12);
  expect(placeMenu(new DOMRect(332, 150, 46, 46), { width: 250, height: 340 }, { width: 844, height: 390 })).toEqual({ left: 390, top: 12, side: 'right' }); // neither below nor above: beside it
  expect(placeMenu(new DOMRect(172, 150, 46, 46), { width: 250, height: 340 }, { width: 390, height: 390 })).toEqual({ left: 12, top: 208, side: 'below', height: 170 }); // nowhere: where there is more room, and its list scrolls
  expect(placeMenu(new DOMRect(172, 200, 46, 46), { width: 250, height: 340 }, { width: 390, height: 390 })).toEqual({ left: 12, top: 12, side: 'above', height: 176 });
});

test('the veil of a menu takes the tap that closes it', () => {
  expect(menuCss.match(/\.ui-menu-veil \{[^}]*\}/)![0]).not.toContain('pointer-events');
});

test('veils and panels share one layer, so each darkens all that opened before it', () => {
  const layers = [menuCss, veilCss, dialogCss, drawerCss].flatMap((css) => css.match(/z-index: [^;]+/g));
  expect(layers).toHaveLength(5);
  expect([...new Set(layers)]).toEqual(['z-index: var(--ui-z-over)']);
});

test('over a level, where a finger scrolls nothing, all that lies over it still scrolls: its contents too', () => {
  const rule = baseCss.split('\n').find((l) => l.includes('touch-action: pan-y'))!;
  for (const over of ['ui-drawer-in', 'ui-dialog', 'ui-menu-in', 'ui-page-over']) {
    document.body.innerHTML = `<div class="${over}"><section><p></p><input></section></div>`;
    const reached = [...document.querySelectorAll(rule.slice(0, rule.indexOf('{')))].map((e) => e.tagName);
    expect(reached, over).toEqual(['DIV', 'SECTION', 'P']); // a slider keeps its own
  }
  document.body.innerHTML = '';
});

test('a closed drawer slides out: out of reach at once, gone when it has moved', () => {
  const runs: { el: Element; done?: () => void }[] = [];
  Element.prototype.animate = function (this: Element) { const run: any = { el: this, set onfinish(f: () => void) { run.done = f; } }; runs.push(run); return run; } as any;
  onTestFinished(() => { delete (Element.prototype as any).animate; });
  render(() => <Both />);
  click(button('A'));
  const drawer = screen.getByRole('dialog', { name: 'Tools' });
  click(document.querySelector('.ui-drawer-veil')!);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(overlayOpen()).toBe(false);
  expect(document.activeElement).toBe(button('A'));
  expect(drawer.isConnected).toBe(true);
  expect(drawer.closest('[inert]')).toBeTruthy();
  expect(runs.map((r) => r.el)).toEqual([drawer, document.querySelector('.ui-drawer-veil')]);
  for (const r of runs) r.done?.();
  expect(drawer.isConnected).toBe(false);
  expect(document.querySelector('.ui-drawer-veil')).toBeNull();
});

test('a drawer closes by its grip, which has a name', () => {
  render(() => <Both />);
  click(button('A'));
  const grip = button('Close');
  // dragged a little and let go: it stays, although the browser sends a click after that
  fireEvent.pointerDown(grip, { clientY: 100 }); fireEvent.pointerMove(grip, { clientY: 130 }); fireEvent.pointerUp(grip, { clientY: 130 }); fireEvent.click(grip);
  expect(screen.getByRole('dialog', { name: 'Tools' })).toBeTruthy();
  fireEvent.click(grip);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the page stands still while something lies over it; what lies over it still scrolls', () => {
  render(() => <Both />);
  /** whether a finger (or the wheel) that starts there scrolls something */
  const scrolls = (el: Element, type = 'touchmove') => el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  expect(scrolls(button('A'))).toBe(true);
  click(button('A'));
  const list = document.querySelector<HTMLElement>('.ui-drawer-in')!;
  expect(scrolls(button('last'))).toBe(false); // all of it is seen: nothing to scroll but the page
  list.style.overflowY = 'auto';
  Object.defineProperty(list, 'scrollHeight', { value: 900 }); Object.defineProperty(list, 'clientHeight', { value: 300 });
  expect(scrolls(button('last'))).toBe(true);
  const wheel = (deltaY: number) => button('last').dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
  expect([wheel(50), wheel(-50)]).toEqual([true, false]); // at its top, the page would move
  list.scrollTop = 600;
  expect([wheel(50), wheel(-50)]).toEqual([false, true]);
  expect(scrolls(document.querySelector('.ui-veil')!)).toBe(false);
  expect(scrolls(document.body, 'wheel')).toBe(false);
  click(button('B'));
  expect(scrolls(button('last'))).toBe(false); // under the menu
  expect(scrolls(document.querySelector('.ui-menu-veil')!)).toBe(false);
  escape(); escape();
  expect(scrolls(button('A'))).toBe(true);
});
