import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { EditorTips, tipsDue } from './EditorTips';

const touch = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

test('the tips open by themselves once, on a touch screen only', () => {
  touch(false);
  expect(tipsDue()).toBe(false);
  touch(true);
  expect(tipsDue()).toBe(true);
  const closed = vi.fn();
  render(() => <EditorTips onClose={closed} />);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(closed).toHaveBeenCalled();
  expect(tipsDue()).toBe(false);
});
