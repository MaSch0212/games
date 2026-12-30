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
vi.mock('./renderer', () => ({ createRenderer: (_c: unknown, _s: unknown, { hear }: { hear: (h: { kind: 'rest' }) => void }) => new Proxy({ cellAt: () => -1, settled: (done: () => void) => { done(); }, show: () => hear({ kind: 'rest' }) } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) }) }));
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
const belt = () => screen.getByRole('button', { name: /on the belt/ }).getAttribute('aria-label')!.match(/^\d+/)?.[0];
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
  expect(JSON.parse(localStorage.getItem('games.won')!)).toEqual(['/marbles/level/1', '/marbles']);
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
  await screen.findByText('The belt ran over!', {}, { timeout: 3000 });
  expect(save.isDone(narrow)).toBe(false);
  fireEvent.keyDown(window, { key: 'z' });
  await waitFor(() => expect(screen.queryByText('The belt ran over!')).toBeNull());
  await waitFor(() => expect(Number(belt())).toBeLessThan(18));
});

test('a belt that is just full is not lost, which is said once', async () => {
  await open(level({ ...narrow, id: 'justfull', room: 3 }));
  keys('e', 'ArrowLeft', 'Enter');
  await screen.findByText(/^The belt is full, but you haven’t lost/);
  keys('z');
  await waitFor(() => expect(screen.queryByText(/^The belt is full, but/)).toBeNull());
  keys('e', 'ArrowLeft', 'Enter');
  await waitFor(() => expect(belt()).toBe('9'));
  expect(screen.queryByText(/^The belt is full, but/)).toBeNull();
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

test('three marbles more than the best: three stars and Flawless, but not Optimal', async () => {
  const near = level({ id: 'near', par: 6 });
  save.recordWin(near, 9, false);
  expect([save.starsOf(near), save.flawless('near'), save.optimal('near')]).toEqual([3, true, false]);
  save.recordWin(near, 6, false);
  expect(save.optimal('near')).toBe(true);
  await open(near);
  fireEvent.click(button('More'));
  await screen.findByText('up to 9 marbles');
  screen.getByText('up to 6 marbles');
});

test('feedback out of More takes the level and the boxes opened along', async () => {
  const { about, closeFeedback, refreshFeedback } = await import('../../shared/feedback');
  const says = async (enabled: boolean) => { const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ enabled })); await refreshFeedback(); f.mockRestore(); };
  await says(true);
  await open(narrow);
  keys('e', 'ArrowLeft', 'Enter');
  fireEvent.click(button('More'));
  fireEvent.click(await screen.findByRole('button', { name: 'Feedback' }));
  await waitFor(() => expect(about()).not.toBeNull());
  expect(about()!.details).toContainEqual(['Game', 'Marbles']);
  const state = JSON.parse(about()!.state!);
  expect(state).toMatchObject({ level: { id: 'narrow' }, won: false, lost: false });
  expect(state.played.taps).toHaveLength(1);
  closeFeedback();
  await says(false);
});

test('the belt\'s number says what it counts when it is tapped, and a move closes that', async () => {
  await open(two);
  const sign = await screen.findByRole('button', { name: '0 of 12 on the belt' });
  fireEvent.click(sign);
  expect(sign.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText(/0 of 12 places are taken/)).toBeTruthy();
  keys('e', 'Enter');
  await waitFor(() => expect(screen.queryByText(/places are taken/)).toBeNull());
});
