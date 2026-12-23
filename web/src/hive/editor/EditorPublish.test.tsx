import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';

// signed in, and every level already checked solvable
vi.mock('../../shared/account', async (orig) => ({ ...(await orig<object>()), signInEnabled: () => true, signedIn: () => true, username: () => 'Ann' }));
vi.mock('../state/checker', async (orig) => ({
  ...(await orig<object>()),
  knownCheck: () => ({ status: 'ok', tier: 1, stars: [1, 0], par: 60, features: ['count'] }),
  check: () => new Promise(() => {}),
}));

const { mine } = await import('../state/mine');
const { EditorPage } = await import('./EditorPage');

function open(path: string) {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/hive/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
}
const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

test('Play stores the check and the trimmed comb of a level that has neither', async () => {
  localStorage.setItem('games.hive.editorTips', '1');
  const l = mine.create('Loose', { w: 4, h: 4, rows: ['....', '.eE.', '.e..', '....'], marks: ['....', '.nn.', '.n..', '....'], lines: [] });
  open(`/hive/editor/${l.id}`);
  const play = (await screen.findByRole('button', { name: /^Play/ })) as HTMLButtonElement;
  expect([play.disabled, mine.find(l.id)!.check]).toEqual([false, undefined]);
  fireEvent.click(play);
  await vi.waitFor(() => expect(location.pathname).toBe(`/hive/mine/${l.id}`));
  expect(mine.find(l.id)).toMatchObject({ w: 2, check: { status: 'ok' } });
});

test('octagon and block levels publish like hexagon ones', async () => {
  localStorage.setItem('games.hive.editorTips', '1');
  const oct = mine.create('Octagons', { w: 3, h: 3, tiling: 'oct', rows: ['e.e', '.e.', 'e.E'], marks: ['n.n', '.n.', 'n..'], lines: [] });
  open(`/hive/editor/${oct.id}`);
  const b = (await screen.findByRole('button', { name: /^Share/ })) as HTMLButtonElement;
  expect(b.disabled).toBe(false);
  fireEvent.click(b);
  expect(await screen.findByText('Share this level?')).toBeTruthy();
});
