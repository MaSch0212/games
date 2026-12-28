import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { mine } from '../state/mine';
import { EditorPage } from './EditorPage';

vi.mock('../../shared/account', async (load) => ({ ...(await load<object>()), signInEnabled: () => true, signedIn: () => true, username: () => 'Ann' }));

const FIELD = { rows: ['######', '#....1', '#....#', '######'], blocks: ['......', '.A....', '......', '......'], kinds: ['A1'], exits: [] };
const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
  localStorage.setItem('games.marbles.editorTips', '1');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

const open = async (id = '') => {
  window.history.replaceState(null, '', `/marbles/editor${id && `/${id}`}`);
  render(() => <Router><Route path="/marbles/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
  await screen.findByRole('button', { name: /^Save/ });
};
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const more = (name: string | RegExp) => { fireEvent.click(button(/^More/)); fireEvent.click(screen.getByRole('menuitem', { name })); };

test('a new level starts as an empty field: something is missing, nothing to play or share', async () => {
  await open();
  await screen.findByRole('button', { name: /missing/ }, { timeout: 3000 });
  expect([button(/^Play/).disabled, button(/^Share/).disabled]).toEqual([true, true]);
});

test('a level that can be won learns its check, can be played and shows its solution', async () => {
  const { id } = mine.create('One out', FIELD);
  await open(id);
  await vi.waitFor(() => expect(button(/^Play/).disabled).toBe(false), 4000);
  expect(mine.find(id)!.check).toMatchObject({ status: 'ok', par: 1 });
  more(/^Solution/);
  await screen.findByText('Move 0 of 1');
  fireEvent.click(button(/^Next/));
  await screen.findByText('Move 1 of 1');
});

test('Clear empties the field, Undo brings it back; the solution of a copied level stays secret', async () => {
  const { id } = mine.create('Copied', FIELD, { status: 'ok', par: 1, tier: 1, label: 'Easy', features: [] }, true);
  await open(id);
  await vi.waitFor(() => expect(button(/^Play/).disabled).toBe(false), 4000);
  more(/^Solution/);
  expect(screen.queryByText(/^Move 0/)).toBeNull();
  more(/^Clear/);
  expect(button(/^Save/).disabled).toBe(false);
  fireEvent.click(button(/^Undo/));
  await vi.waitFor(() => expect(button(/^Save/).disabled).toBe(true));
});

test('Generate needs a field of some cells: a smaller one is told so', async () => {
  const { id } = mine.create('Tiny', { rows: ['#####', '#...1', '#####'], blocks: ['.....', '.A...', '.....'], kinds: ['A1'], exits: [] });
  await open(id);
  more(/^Generate/);
  expect(await screen.findByText(/Draw at least/)).toBeTruthy();
});
