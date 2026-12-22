import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GuideDialog } from './GuideDialog';
import { HelpDialog } from './HelpDialog';
import { GUIDE, GUIDE_ORDER, guideCards } from './guide-scenes.js';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); // a phone
});
afterEach(() => vi.unstubAllGlobals());
const title = () => document.querySelector('.hb-titles h2')?.textContent;
const over = () => document.querySelector('.hb-over')?.textContent;
const topics = () => [...document.querySelectorAll('.hb-topic-text b')].map((b) => b.textContent);

test('Help is one list with two halves: how to play (basics, controls, the clues met) and the solving techniques', () => {
  const close = vi.fn();
  render(() => <HelpDialog basics feats={['line', 'together']} review onClose={close} />);
  expect(screen.getByRole('heading', { name: 'Help' })).toBeTruthy();
  expect(topics()).toEqual(['Basics', 'Controls', 'Line clues', 'Together']);
  fireEvent.click(screen.getByRole('tab', { name: /Solving techniques/ }));
  expect(topics()).toHaveLength(GUIDE_ORDER.length);
  expect(topics()[0]).toBe('One clue');
  // a technique's examples are its cards, each with its steps
  fireEvent.click(screen.getByRole('button', { name: /Shared caps/ }));
  expect(over()).toBe(`Shared caps · 1 of ${GUIDE.overlap.length}`);
  expect(document.querySelectorAll('.hb-steps li').length).toBeGreaterThan(1);
  expect(document.querySelector('.hb-about')?.textContent).toContain('Works with every kind of clue');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledOnce();
});

test('a tip\'s "How it works" opens the help at the example of its own variation; the way back shows the techniques', () => {
  const second = GUIDE.single[1].id;
  render(() => <HelpDialog basics feats={[]} review at={{ tech: 'single', variant: second }} onClose={() => {}} />);
  expect(over()).toBe(`One clue · 2 of ${GUIDE.single.length}`);
  expect(title()).toBe('It needs every cap');
  fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
  expect(screen.getByRole('tab', { name: /Solving techniques/ }).getAttribute('aria-selected')).toBe('true');
});

test('a variation the guide has no example of opens the technique at its first one', () => {
  render(() => <HelpDialog basics feats={[]} review at={{ tech: 'three', variant: null }} onClose={() => {}} />);
  expect(over()).toBe(`Three clues · 1 of ${GUIDE.three.length}`);
});

test('by itself (a first level, a new clue) the help holds only those cards and ends with "Got it"', () => {
  const done = vi.fn();
  const first = render(() => <HelpDialog basics feats={[]} onClose={done} />);
  expect([over(), title()]).toEqual(['How to play · 1 of 7', 'Basics']);
  expect(screen.queryByRole('tab')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  first.unmount();
  render(() => <HelpDialog basics={false} feats={['line']} onClose={done} />);
  expect([over(), title()]).toEqual(['Something new', 'Line clues']);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(done).toHaveBeenCalledOnce();
});

test('the techniques a difficulty brings are shown by themselves, under its name, and can be closed at any card', () => {
  const close = vi.fn();
  render(() => <GuideDialog only={['inside', 'left', 'count']} tier={2} onClose={close} />);
  const n = guideCards().filter((c: { tech: string }) => ['inside', 'left', 'count'].includes(c.tech)).length;
  expect(over()).toBe(`New on Medium · One inside another · 1 of ${n}`);
  expect(screen.queryByRole('tab')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledOnce();
});
