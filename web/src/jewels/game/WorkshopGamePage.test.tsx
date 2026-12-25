import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';
import { checkLevel } from '../core/check.js';
import { LEVELS } from '../levels';
import { mine, type JewelCheck } from '../state/mine';
import { save } from '../state/save';
import { Game } from './Game';
import { OwnGamePage } from './WorkshopGamePage';

const counted = vi.hoisted(() => ({ moveDone: vi.fn(), undone: vi.fn(), levelWon: vi.fn() }));
vi.mock('../achievements', async (load) => ({ ...(await load<object>()), ...counted }));
// the board is shown at once, and gives the test its moves
const input = vi.hoisted(() => ({ move: (_: unknown) => {} }));
vi.mock('./renderer.js', async (load) => ({
  ...(await load<object>()),
  createRenderer: () => new Proxy({}, { get: (_, name) => (name === 'play' ? () => Promise.resolve() : () => undefined) }),
}));
vi.mock('./input', () => ({ attachInput: (_: unknown, o: { move: (m: unknown) => void }) => { input.move = o.move; return () => {}; } }));

const board = { rows: ['a.a.b.a.', 'c.d.a.d.', 'd.c.d.c.'], colors: 5, seed: 7, goals: { points: 30 } };
const ok = checkLevel(board) as JewelCheck;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  for (const f of ['basic', 'specials', ...LEVELS[0]!.features]) save.markSeen(f);
});
const open = (path: string, route: string, component: () => ReturnType<typeof Game>) => {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path={route} component={component} /><Route path="*" component={() => null} /></Router>);
};

test('an own level, played from the editor, leads back to its editor', () => {
  expect(ok.status).toBe('ok');
  const l = mine.create('Back test', board, ok);
  open(`/jewels/mine/${l.id}`, '/jewels/mine/:id', OwnGamePage as never);
  expect(screen.getByRole('link', { name: /Level editor/ }).getAttribute('href')).toBe(`/jewels/editor/${l.id}`);
});

test('a level a player built counts for no achievement, one of the game’s own does', () => {
  const swap = { kind: 'swap', a: 2, b: 6 };
  for (const [builtBy, times] of [['me', 0], ['player', 0], [undefined, 1]] as const) {
    vi.clearAllMocks();
    const def = { ...board, ...(ok as Extract<JewelCheck, { status: 'ok' }>), id: `count-${builtBy}`, moves: 9, goals: { points: 5000 } };
    open('/play', '/play', () => <Game def={def} num="1" builtBy={builtBy} />);
    input.move(swap);
    fireEvent.click(screen.getAllByRole('button', { name: 'Undo' }).pop()!);
    expect([counted.moveDone.mock.calls.length, counted.undone.mock.calls.length]).toEqual([times, times]);
    document.body.innerHTML = '';
    // the same with a goal the first move reaches
    open('/play', '/play', () => <Game def={{ ...def, id: `win-${builtBy}`, goals: { points: 30 } }} num="1" builtBy={builtBy} />);
    input.move(swap);
    expect(counted.levelWon).toHaveBeenCalledTimes(times);
    document.body.innerHTML = '';
  }
});

test('a level, once won, opens a copy of its own in the editor', async () => {
  const lv = LEVELS[0]!;
  open('/jewels/level/1', '/jewels/level/:n', () => <Game def={lv} kind="Level" num="1" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(screen.queryByRole('button', { name: 'Edit a copy' })).toBeNull(); // not won yet
  save.recordWin(lv, 1e6, 10, false);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit a copy' }));
  const copy = mine.list()[0]!;
  await vi.waitFor(() => expect(location.pathname).toBe(`/jewels/editor/${copy.id}`));
  expect(copy).toMatchObject({ name: 'Level 1 (copy)', copied: true, rows: lv.rows, seed: lv.seed, goals: lv.goals });
});

test('a sync that leaves the level as it is leaves the running game alone; a changed one starts anew', () => {
  const l = mine.create('Sync test', board, ok);
  open(`/jewels/mine/${l.id}`, '/jewels/mine/:id', OwnGamePage as never);
  const game = document.querySelector('.ui-play');
  expect(game).not.toBeNull();
  expect(mine.absorb([{ ...l, name: 'Renamed elsewhere', updatedAt: l.updatedAt + 10 }])).toBe(true);
  expect(document.querySelector('.ui-play')).toBe(game);
  mine.absorb([{ ...l, seed: 8, updatedAt: l.updatedAt + 20 }]);
  expect(document.querySelector('.ui-play')).not.toBeNull();
  expect(document.querySelector('.ui-play')).not.toBe(game);
});
