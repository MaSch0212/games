import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HelpDialog } from './HelpDialog';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => vi.unstubAllGlobals());

test('a level with much that is new asks first; "Play anyway" leads to its cards, which can be skipped', () => {
  const leave = vi.fn(), done = vi.fn();
  render(() => <HelpDialog basics={false} feats={['stone', 'bomb', 'wild']} much={{ what: '3 kinds of bubble and obstacle', leave }} onClose={done} />);
  expect(screen.getByText('This level uses 3 kinds of bubble and obstacle you have not met yet.')).toBeTruthy();
  expect(document.querySelector('.ui-help')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'To the campaign' }));
  expect(leave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Play anyway' }));
  expect(document.querySelector('.ui-help-over')?.textContent).toBe('Some new things · 1 of 3');
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(done).toHaveBeenCalledOnce();
});
