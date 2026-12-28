// The frame round Marbles' board: boxes opened with the keys, Undo, the win and what a lost level offers. The board itself is not
// drawn here.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import type { MarblesLevel } from '../levels';
import { mine } from '../state/mine';
import { save } from '../state/save';
import { FEATURES } from '../core/features.js';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs
vi.mock('./renderer', () => ({ createRenderer: () => new Proxy({ cellAt: () => -1, settled: (done: () => void) => { done(); } } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) }) }));
const { Game } = await import('./Game');

const level = (more: Partial<MarblesLevel>): MarblesLevel => ({ id: 'test', rows: ['12'], parts: [], covers: [], lanes: ['111', '222'], room: 4, par: 1, tier: 2, label: 'Medium', features: [], ...more });
const two = level({});
// only the blue box can start: the other two leave more than the belt holds
const narrow = level({ id: 'narrow', rows: ['132'], lanes: ['222111333'] });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  save.markSeen(['basic', ...FEATURES]);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const next = vi.fn();
const open = async (def: MarblesLevel) => {
  window.history.replaceState(null, '', '/marbles/level/1');
  render(() => <Router><Route path="*" component={() => <Game def={def} kind="Level" num="1" campaign onNext={next} />} /></Router>);
  await screen.findByRole('button', { name: 'More' });
};
const keys = (...all: string[]) => { for (const key of all) fireEvent.keyDown(window, { key }); };
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const belt = () => document.querySelector('.ui-play')!.textContent!.match(/On the belt\s*(?:99)?(\d+)/)?.[1];
// E: the free box at the lower right, then on to the left

test('a box chosen and opened with the keys pours its marbles; Undo takes it back', async () => {
  await open(narrow);
  expect(button(/^Undo/).disabled).toBe(true);
  keys('e', 'ArrowLeft', 'Enter'); // yellow, which has no tray yet
  await waitFor(() => expect(belt()).toBe('9'));
  keys('z');
  await waitFor(() => expect(belt()).toBe('0'));
  expect(button(/^Undo/).disabled).toBe(true);
});

test('every box open: the win has three stars and both badges, and is kept', async () => {
  await open(two);
  keys('e', 'Enter', 'e', 'Enter');
  const win = await screen.findByRole('dialog', {}, { timeout: 3000 });
  within(win).getByRole('img', { name: 'Flawless' });
  expect([save.isDone(two), save.flawless('test'), save.optimal('test')]).toEqual([true, true, true]);
  fireEvent.click(within(win).getByRole('button', { name: /^Next level/ }));
  expect(next).toHaveBeenCalled();
});

test('a level left in the middle goes on where it was, unless it was made anew since', async () => {
  await open(narrow);
  keys('e', 'ArrowLeft', 'Enter');
  cleanup();
  await open(narrow);
  expect(belt()).toBe('9');
  cleanup();
  await open(level({ ...narrow, room: 5 }));
  expect(belt()).toBe('0');
});

test('a belt that runs over loses the level; Undo goes back to where it can be won', async () => {
  await open(narrow);
  keys('e', 'ArrowLeft', 'Enter', 'ArrowLeft', 'e', 'ArrowLeft', 'Enter');
  await screen.findByText('The belt is full!', {}, { timeout: 3000 });
  expect(save.isDone(narrow)).toBe(false);
  fireEvent.keyDown(window, { key: 'z' });
  await waitFor(() => expect(screen.queryByText('The belt is full!')).toBeNull());
  await waitFor(() => expect(Number(belt())).toBeLessThan(18));
});

// the blue box waits behind the red one: with yellow open first there is no room for red any more
const stuck = level({ id: 'stuck', rows: ['2#', '13'], lanes: ['222111333'] });
test('where nothing can be won any more, Stuck takes the place of Tip and leads back', async () => {
  await open(stuck);
  keys('e', 'Enter');
  await waitFor(() => button(/^Stuck/), { timeout: 3000 });
  fireEvent.click(screen.getAllByRole('button', { name: /^Undo/ })[0]!);
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Stuck/ })).toBeNull());
});

test('a win after a tip has no badges', async () => {
  const tipped = level({ id: 'tipped' });
  await open(tipped);
  fireEvent.click(button(/^Tip/));
  await screen.findByText('Open the box with the golden ring.', {}, { timeout: 3000 });
  keys('e', 'Enter', 'e', 'Enter');
  await waitFor(() => expect(save.isDone(tipped)).toBe(true));
  expect([save.flawless('tipped'), save.optimal('tipped')]).toEqual([false, false]);
});

test('once won, More opens a copy of the level in the editor', async () => {
  const def = level({ id: 'copy' });
  await open(def);
  fireEvent.click(button('More'));
  expect(screen.queryByRole('button', { name: 'Edit a copy' })).toBeNull();
  save.recordWin(def, 1, false, false, false);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit a copy' }));
  const copy = mine.list()[0]!;
  expect([copy.name, copy.copied, copy.lanes]).toEqual(['Level 1 (copy)', true, def.lanes]);
  await waitFor(() => expect(location.pathname).toBe(`/marbles/editor/${copy.id}`));
});

test('too slow for the target time: three stars and Flawless, but not Swift; the clock stands still while More is open', async () => {
  const clock = vi.spyOn(performance, 'now');
  let at = 1000;
  clock.mockImplementation(() => at);
  const slow = level({ id: 'slow' });
  await open(slow);
  expect(document.querySelector('.ui-play')!.textContent).toContain('0:15'); // the target: 5 s and 3 s a box, in steps of 5
  keys('e', 'Enter');
  fireEvent.click(button('More'));
  at += 60000;
  fireEvent.click(button('More'));
  at += 16000;
  keys('e', 'Enter');
  await waitFor(() => expect(save.isDone(slow)).toBe(true));
  expect([save.starsOf(slow), save.flawless('slow'), save.optimal('slow')]).toEqual([3, true, false]);
  await screen.findByText('0:16 / 0:15', {}, { timeout: 3000 });
  clock.mockRestore();
});
