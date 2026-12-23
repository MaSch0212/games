import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TutorialDialog } from './TutorialDialog';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => vi.unstubAllGlobals());

test('a level with much that is new asks first; "Play anyway" leads to its cards, which can be skipped', () => {
  const leave = vi.fn(), done = vi.fn();
  render(() => <TutorialDialog features={['ice', 'holes', 'lasers']} much={{ what: '3 features', leave }} onClose={done} />);
  expect(screen.getByText('This level uses 3 features you have not met yet.')).toBeTruthy();
  expect(document.querySelector('.ui-help')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'To the campaign' }));
  expect(leave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Play anyway' }));
  expect(screen.getByRole('heading', { level: 2, name: 'Ice' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(done).toHaveBeenCalledOnce();
});

test('without it the cards come at once', () => {
  render(() => <TutorialDialog features={['ice']} onClose={() => {}} />);
  expect(screen.getByRole('heading', { level: 2, name: 'Ice' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Play anyway' })).toBeNull();
});
