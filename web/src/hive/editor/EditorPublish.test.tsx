import { cleanup, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, expect, test, vi } from 'vitest';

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
afterEach(() => cleanup());

test('octagon and block levels publish like hexagon ones', () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  const oct = mine.create('Octagons', { w: 3, h: 3, tiling: 'oct', rows: ['e.e', '.e.', 'e.E'], marks: ['n.n', '.n.', 'n..'], lines: [] });
  open(`/hive/editor/${oct.id}`);
  const b = screen.getByRole('button', { name: /^Share/ }) as HTMLButtonElement;
  expect(b.disabled).toBe(false);
  expect(b.title).toBe('Share this level with all players');
});
