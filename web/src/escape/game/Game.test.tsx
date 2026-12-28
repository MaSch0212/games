// The frame round Escape's board: moves with the keys, Undo, the win and what a lost level offers. The board itself is not
// drawn here.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import type { EscapeLevel } from '../levels';
import { mine } from '../state/mine';
import { save } from '../state/save';
import { FEATURES } from '../core/features.js';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs
vi.mock('./renderer', () => ({ createRenderer: () => new Proxy({ blockAt: () => -1, cellAt: () => [0, 0] } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) }) }));
const { Game } = await import('./Game');

const level = (more: Partial<EscapeLevel>): EscapeLevel => ({ id: 'test', rows: ['######', '#....1', '######'], blocks: ['......', '.A.B..', '......'], kinds: ['A1', 'B1'], exits: [], par: 2, tier: 2, label: 'Medium', features: [], ...more });
const two = level({});
// B must leave with the first move, or its bomb goes off
const bomb = level({ id: 'bomb', kinds: ['A1', 'B1f1'], features: ['fuse'] });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  save.markSeen(['basic', ...FEATURES]);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const next = vi.fn();
const open = async (def: EscapeLevel) => {
  window.history.replaceState(null, '', '/escape/level/1');
  render(() => <Router><Route path="*" component={() => <Game def={def} kind="Level" num="1" campaign onNext={next} />} /></Router>);
  await screen.findByRole('button', { name: 'More' });
};
const keys = (...all: string[]) => { for (const key of all) fireEvent.keyDown(window, { key }); };
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const moves = () => document.querySelector('.ui-play')!.textContent!.match(/Moves?\s*(?:99)?(\d+)/)?.[1];

test('a block chosen and pushed with the keys is one move once let go; Undo takes it back', async () => {
  await open(two);
  expect(button(/^Undo/).disabled).toBe(true);
  keys('q', 'ArrowRight', 'Enter'); // the last block, a cell to the right
  expect(moves()).toBe('1');
  keys('z');
  expect(moves()).toBe('0');
  expect(button(/^Undo/).disabled).toBe(true);
});

test('both out in two moves: the win has three stars and both badges, and is kept', async () => {
  await open(two);
  keys('q', 'ArrowRight', 'ArrowRight', 'q', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight');
  const win = await screen.findByRole('dialog', {}, { timeout: 3000 });
  within(win).getByRole('img', { name: 'Flawless' });
  expect([save.best('test'), save.flawless('test'), save.optimal('test')]).toEqual([2, true, true]);
  expect(JSON.parse(localStorage.getItem('games.won')!)).toEqual(['/escape/level/1', '/escape']);
  fireEvent.click(within(win).getByRole('button', { name: /^Next level/ }));
  expect(next).toHaveBeenCalled();
});

test('a level left in the middle goes on where it was, unless it was made anew since', async () => {
  await open(two);
  keys('q', 'ArrowRight', 'Enter');
  cleanup();
  await open(two);
  expect(moves()).toBe('1');
  cleanup();
  await open(level({ kinds: ['A1', 'B1h'] }));
  expect(moves()).toBe('0');
});

test('a bomb that goes off loses the level; Undo goes back to where it can be won', async () => {
  await open(bomb);
  keys('e', 'ArrowRight', 'Enter'); // the other one first
  await screen.findByText('Boom!', {}, { timeout: 3000 });
  expect(save.isDone(bomb)).toBe(false);
  fireEvent.keyDown(window, { key: 'z' });
  await waitFor(() => expect(screen.queryByText('Boom!')).toBeNull());
  expect(moves()).toBe('0');
  keys('q', 'ArrowRight', 'ArrowRight');
  expect(moves()).toBe('1');
});

test('where nothing can be won any more, Stuck takes the place of Tip and leads back', async () => {
  // the exit takes one block only, and the block that is let out first is the wrong one: the other one's exit is the same
  const stuck = level({ id: 'stuck', rows: ['######', '#....A', '######'], kinds: ['A1', 'B12'], exits: ['A1x1'], features: ['count'] });
  await open(stuck);
  keys('q', 'ArrowRight', 'ArrowRight');
  await waitFor(() => button(/^Stuck/), { timeout: 3000 });
  fireEvent.click(screen.getAllByRole('button', { name: /^Undo/ })[0]!);
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Stuck/ })).toBeNull());
});

test('a tip shows the next move of a shortest way; the win after it has no badges', async () => {
  const tipped = level({ id: 'tipped' });
  await open(tipped);
  fireEvent.click(button(/^Tip/));
  await screen.findByText(/arrow/i, {}, { timeout: 3000 });
  keys('q', 'ArrowRight', 'ArrowRight', 'q', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight');
  await waitFor(() => expect(save.isDone(tipped)).toBe(true));
  expect([save.flawless('tipped'), save.optimal('tipped')]).toEqual([false, false]);
});

test('once won, More opens a copy of the level in the editor', async () => {
  const def = level({ id: 'copy' });
  await open(def);
  fireEvent.click(button('More'));
  expect(screen.queryByRole('button', { name: 'Edit a copy' })).toBeNull();
  save.recordWin(def, 2, false, false, false);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit a copy' }));
  const copy = mine.list()[0]!;
  expect([copy.name, copy.copied, copy.kinds]).toEqual(['Level 1 (copy)', true, def.kinds]);
  await waitFor(() => expect(location.pathname).toBe(`/escape/editor/${copy.id}`));
});

test('a bomb that goes off where the level was lost already says only Boom, and Undo shows Stuck again', async () => {
  // the numbered exit takes one block; B out through it leaves A inside for good, and C's bomb burns on
  await open(level({ id: 'both', rows: ['######', '#....A', '2....#', '######'], blocks: ['......', '.A.B..', '..C...', '......'], kinds: ['A1', 'B1', 'C3f3'], exits: ['A1x1'], features: ['count', 'fuse'] }));
  keys('q', 'q', 'ArrowRight', 'ArrowRight');
  await waitFor(() => button(/^Stuck/), { timeout: 3000 });
  keys('e', 'ArrowRight', 'Enter');
  keys('e', 'ArrowLeft', 'Enter');
  await screen.findByText('Boom!', {}, { timeout: 3000 });
  expect(screen.queryByRole('button', { name: /^Stuck/ })).toBeNull();
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
  await waitFor(() => button(/^Stuck/));
});

test('a tip asked for as the level is lost leaves the message of Stuck, with its ways back', async () => {
  await open(level({ id: 'race', rows: ['######', '#....A', '2....#', '######'], blocks: ['......', '.A.B..', '......', '......'], kinds: ['A1', 'B1'], exits: ['A1x1'], features: ['count'] }));
  keys('q', 'ArrowRight', 'ArrowRight', 't');
  await waitFor(() => button(/^Stuck/), { timeout: 3000 });
  await new Promise((ok) => setTimeout(ok, 100));
  expect(screen.queryByText(/No tip from here/)).toBeNull();
  expect(screen.getAllByRole('button', { name: /^Restart/ }).length).toBeGreaterThan(0);
});
