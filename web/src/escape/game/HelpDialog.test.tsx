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
  render(() => <HelpDialog basics={false} feats={['stone', 'ice', 'fuse']} much={{ what: '3 extras', leave }} onClose={done} />);
  expect(screen.getByText('This level uses 3 extras you have not met yet.')).toBeTruthy();
  expect(document.querySelector('.ui-help')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'To the campaign' }));
  expect(leave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Play anyway' }));
  expect(document.querySelector('.ui-help-over')?.textContent).toBe('Some new things · 1 of 3');
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(done).toHaveBeenCalledOnce();
});

test('extras not met yet are listed too, and say so', () => {
  render(() => <HelpDialog basics feats={['ice', 'paint']} met={(f) => f === 'ice'} review onClose={() => {}} />);
  const topic = (name: string) => [...document.querySelectorAll('.ui-help-topic')].find((b) => b.querySelector('b')?.textContent === name)!.textContent;
  expect([topic('Ice'), topic('Paint')]).toEqual(['Ice', 'PaintNot met yet']);
});

test('opened by the player it has the basics, the level’s extras and the controls', () => {
  render(() => <HelpDialog basics feats={['ice']} review onClose={() => {}} />);
  for (const name of [/The basics|Basics/, /Ice/, /Controls/]) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
});
