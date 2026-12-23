import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { afterEach, expect, test, vi } from 'vitest';
import { Dialog } from '../shared/ui/Dialog';
import { overlayOpen } from '../shared/ui/overlay';
import { achievements } from './store';
import { AchievementToast } from './Toast';

test('something else earned (a new outfit) is told in the toast, with a link to where it is', () => {
  render(() => (<Router root={(p) => <>{p.children}<AchievementToast /></>}><Route path="*" component={() => null} /></Router>));
  achievements.push({ notice: { icon: 'shirt', kicker: 'New in your wardrobe', title: 'Santa hat', text: 'Wear it any day.', href: '/settings' } });
  const toast = screen.getByRole('status');
  expect(toast.textContent).toContain('New in your wardrobe');
  expect(toast.textContent).toContain('Santa hat');
  expect(screen.getByRole('link', { name: 'Show' }).getAttribute('href')).toBe('/settings');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('status')).toBeNull();
});

afterEach(() => vi.useRealTimers());
const hat = { notice: { icon: 'shirt', kicker: 'New in your wardrobe', title: 'Santa hat', text: 'Wear it any day.', href: '/settings' } };

/** A level with a dialog over it that can be closed, and one (such as the win) that only its page ends. */
function overDialogs() {
  window.history.replaceState(null, '', '/level');
  const closed = vi.fn(), [open, setOpen] = createSignal(true);
  const Level = () => (
    <>
      <Dialog label="Win"><button>Next level</button></Dialog>
      <Show when={open()}><Dialog label="List" onClose={() => { closed(); setOpen(false); }}><button>In the list</button></Dialog></Show>
    </>
  );
  render(() => <Router root={(p) => <>{p.children}<AchievementToast /></>}><Route path="/level" component={Level} /><Route path="*" component={() => <p>Another page</p>} /></Router>);
  return { closed };
}
const button = (name: string) => screen.getByRole('button', { name });
const tab = (shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey });

test('over an open dialog it is in reach: before the dialog opened or after', async () => {
  achievements.push(hat);
  overDialogs(); // the dialogs open with the toast on screen
  await screen.findByRole('dialog', { name: 'List' });
  expect(screen.getByRole('status').closest('[inert]')).toBeNull();
  achievements.push({ ...hat, notice: { ...hat.notice, title: 'Party hat' } });
  achievements.shift(); // the next one comes with them open
  expect(screen.getByRole('status').textContent).toContain('Party hat');
  expect(screen.getByRole('status').closest('[inert]')).toBeNull();
});

test('Tab leads from the dialog into it and back, and it waits while the focus is in it', async () => {
  overDialogs();
  await screen.findByRole('dialog', { name: 'List' });
  vi.useFakeTimers();
  achievements.push(hat);
  const list = screen.getByRole('dialog', { name: 'List' }), show = screen.getByRole('link', { name: 'Show' });
  const all = [...list.querySelectorAll('button')];
  all.at(-1)!.focus();
  tab();
  expect(document.activeElement).toBe(show);
  vi.advanceTimersByTime(20_000);
  expect(screen.getByRole('status')).toBeTruthy();
  tab(); tab();
  expect(document.activeElement).toBe(all[0]);
  tab(true);
  expect(screen.getByRole('status').contains(document.activeElement)).toBe(true);
  tab(true); tab(true);
  expect(document.activeElement).toBe(all.at(-1));
  vi.advanceTimersByTime(6000);
  expect(screen.queryByRole('status')).toBeNull();
});

test('closed by its own button it gives the focus back and closes nothing below', async () => {
  const { closed } = overDialogs();
  await screen.findByRole('dialog', { name: 'List' });
  achievements.push(hat);
  button('In the list').focus();
  const close = screen.getByRole('status').querySelector('button')!;
  close.focus();
  fireEvent.pointerDown(close); fireEvent.click(close);
  expect(screen.queryByRole('status')).toBeNull();
  expect(document.activeElement).toBe(button('In the list'));
  expect(closed).not.toHaveBeenCalled();
});

test('its link leaves an open dialog cleanly', async () => {
  const { closed } = overDialogs();
  await screen.findByRole('dialog', { name: 'List' });
  achievements.push(hat);
  fireEvent.click(screen.getByRole('link', { name: 'Show' }));
  await screen.findByText('Another page');
  expect(location.pathname).toBe('/settings');
  expect(closed).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect([overlayOpen(), document.querySelector('[inert]')]).toEqual([false, null]);
});
