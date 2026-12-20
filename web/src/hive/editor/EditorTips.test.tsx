import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { EditorTips, tipsDue } from './EditorTips';

const touch = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

test('the tips open by themselves once, with a finger on a touch screen and a mouse on a desktop', () => {
  touch(false);
  expect(tipsDue()).toBe(true);
  const desk = render(() => <EditorTips onClose={() => {}} />);
  expect(desk.container.querySelector('.edtip-cursor')).not.toBeNull();
  expect(desk.container.querySelector('.edtip-finger')).toBeNull();
  desk.unmount();
  touch(true);
  expect(tipsDue()).toBe(true);
  const closed = vi.fn();
  const phone = render(() => <EditorTips onClose={closed} />);
  expect(phone.container.querySelector('.edtip-finger')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(phone.container.querySelector('.hv-patch')).not.toBeNull(); // the patch tool's scene
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(phone.container.querySelector('.hv-block')).not.toBeNull(); // choosing the cells, the block tool
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(closed).toHaveBeenCalled();
  expect(tipsDue()).toBe(false);
});
