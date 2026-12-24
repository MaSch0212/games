import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HelpDialog } from './HelpDialog';
import { GUIDE, GUIDE_ORDER } from './guide-scenes.js';
import { tutorialSteps } from './tutorial-scenes.js';
import { watchLayout } from '../../shared/layout';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs
const was = [innerWidth, innerHeight];

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 390, innerHeight: 844 }); // a phone
  watchLayout();
});
afterEach(() => { vi.unstubAllGlobals(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); window.dispatchEvent(new Event('resize')); });
const title = () => document.querySelector('.ui-help-titles h2')?.textContent;
const over = () => document.querySelector('.ui-help-over')?.textContent;
const topics = () => [...document.querySelectorAll('.ui-help-topic-text b')].map((b) => b.textContent);

test('Help is one list with two halves: how to play (basics, controls, the clues met) and the solving techniques', () => {
  const close = vi.fn();
  render(() => <HelpDialog basics feats={['line', 'together']} review onClose={close} />);
  expect(screen.getByRole('heading', { name: 'Help' })).toBeTruthy();
  expect(topics()).toEqual(['Basics', 'Controls', 'Line clues', 'Together']);
  fireEvent.click(screen.getByRole('radio', { name: /Solving techniques/ }));
  expect(topics()).toHaveLength(GUIDE_ORDER.length);
  expect(topics()[0]).toBe('One clue');
  // a technique's examples are its cards, each with its steps
  fireEvent.click(screen.getByRole('button', { name: /Shared caps/ }));
  expect(over()).toBe(`Shared caps · 1 of ${GUIDE.overlap.length}`);
  expect(document.querySelectorAll('.ui-help-steps li').length).toBeGreaterThan(1);
  expect(document.querySelector('.ui-help-about')?.textContent).toContain('Works with every kind of number');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledOnce();
});

test('a tip\'s "How it works" opens the help at the example of its own variation; the way back shows the techniques', () => {
  const second = GUIDE.single[1].id;
  render(() => <HelpDialog basics feats={[]} review at={{ tech: 'single', variant: second }} onClose={() => {}} />);
  expect(over()).toBe(`One clue · 2 of ${GUIDE.single.length}`);
  expect(title()).toBe('It needs every cap');
  fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
  expect(screen.getByRole('radio', { name: /Solving techniques/ }).getAttribute('aria-checked')).toBe('true');
});

test('a variation the guide has no example of opens the technique at its first one', () => {
  render(() => <HelpDialog basics feats={[]} review at={{ tech: 'three', variant: null }} onClose={() => {}} />);
  expect(over()).toBe(`Three clues · 1 of ${GUIDE.three.length}`);
});

test('Help lists only the techniques taught so far, and says how many more there are', () => {
  render(() => <HelpDialog basics feats={[]} taught={['single', 'inside']} review onClose={() => {}} />);
  fireEvent.click(screen.getByRole('radio', { name: /Solving techniques/ }));
  expect(topics()).toEqual(['One clue', 'One inside another']);
  expect(document.querySelector('.ui-help-more')?.textContent).toBe(`${GUIDE_ORDER.length - 2} more techniques come with later levels.`);
});

test('a trial is listed only once a level showed it, and is never counted among the techniques to come', () => {
  render(() => <HelpDialog basics feats={[]} taught={['single', 'deep']} review onClose={() => {}} />);
  fireEvent.click(screen.getByRole('radio', { name: /Solving techniques/ }));
  expect(topics()).toEqual(['One clue', 'Trial']);
  expect(document.querySelector('.ui-help-more')?.textContent).toBe(`${GUIDE_ORDER.length - 1} more techniques come with later levels.`);
});

test('Controls says how to play with the keyboard, where there is one', () => {
  render(() => <HelpDialog basics feats={[]} taught={[]} review onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: /^Controls/ }));
  expect(screen.getByText('Or with the keyboard:')).toBeTruthy();
  expect([...document.querySelectorAll('.hive-keys kbd')].map((k) => k.textContent)).toEqual(['←', '↑', '↓', '→', 'H', 'E']);
});

test('with no technique taught yet Help has no second half', () => {
  render(() => <HelpDialog basics feats={[]} taught={[]} review onClose={() => {}} />);
  expect(screen.queryByRole('radio')).toBeNull();
  expect(topics()).toEqual(['Basics', 'Controls']);
});

test('before a level: the basics on a first one, the new clues, then the examples of the new techniques, in one run that can be skipped', () => {
  const done = vi.fn();
  const first = render(() => <HelpDialog basics feats={[]} examples={[{ tech: 'single', id: 'need' }]} onClose={done} />);
  expect([over(), title()]).toEqual(['How to play · Basics · 1 of 4', 'What the numbers mean']); // numbers, how to open a cap, mistakes; one example
  expect(document.querySelector('.ui-help-steps li.on')?.textContent).toContain('Under every wax cap there is honey, or nothing.');
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(done).toHaveBeenCalledOnce();
  first.unmount();
  render(() => <HelpDialog basics={false} feats={['line']} examples={[{ tech: 'inside', id: 'same' }, { tech: 'inside', id: 'more' }, { tech: 'count', id: 'sum' }]} onClose={done} />);
  expect([over(), title()]).toEqual(['Some new things · 1 of 4', 'Line clues']);
  for (let i = 0; i < tutorialSteps('line').length; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' })); // a step at a time
  expect([over(), title()]).toEqual(['Some new things · One inside another · 2 of 4', 'The same number']);
  // on the last card there is nothing left to skip
  for (let i = 0; i < 40 && !screen.queryByRole('button', { name: 'Got it' }); i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(done).toHaveBeenCalledTimes(2);
});

test('one new thing is "Something new"; its last step has no Skip', () => {
  render(() => <HelpDialog basics={false} feats={['line']} onClose={() => {}} />);
  expect([over(), title()]).toEqual(['Something new', 'Line clues']);
  for (let i = 1; i < tutorialSteps('line').length; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
});

test('a level with much that is new asks first: to the campaign, or on to its cards', () => {
  const leave = vi.fn(), done = vi.fn();
  render(() => <HelpDialog basics={false} feats={['line', 'radius']} examples={[{ tech: 'inside', id: 'same' }]} much={{ what: '2 kinds of clue and 1 solving technique', leave }} onClose={done} />);
  expect(screen.getByRole('heading', { name: 'Much is new here' })).toBeTruthy();
  expect(screen.getByText('This level uses 2 kinds of clue and 1 solving technique you have not met yet.')).toBeTruthy();
  expect(document.querySelector('.ui-help')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'To the campaign' }));
  expect(leave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Play anyway' }));
  expect([over(), title()]).toEqual(['Some new things · 1 of 3', 'Line clues']);
  expect(done).not.toHaveBeenCalled();
});
