import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { QuestionHost } from '../../shared/ui/Question';
import { save } from '../state/save';
import { arcade } from '../state/arcade';
import { Arcade, type Mode } from './Arcade';

const run = vi.hoisted(() => ({ lost: false }));
vi.mock('../core/arcade.js', async (all) => ({ ...(await all<object>()), rushLost: () => run.lost }));
vi.mock('../../shared/account', async (all) => ({ ...(await all<object>()), signInEnabled: () => true }));
watchLayout();

beforeEach(() => {
  cleanup();
  Object.assign(window, { innerWidth: 390, innerHeight: 844 }); // a phone: New board and Restart are under More
  window.dispatchEvent(new Event('resize'));
  run.lost = false;
  localStorage.removeItem('games.bubbles.arcade.v1');
  arcade.clearZenBoard();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('fetch', async () => new Response('[]'));
  for (const f of ['basic', 'zen', 'rush']) save.markSeen(f);
});

function open(mode: Mode) {
  window.history.replaceState(null, '', `/bubbles/${mode}`);
  return render(() => <><QuestionHost /><Router><Route path="/bubbles/:mode" component={() => <Arcade mode={mode} />} /><Route path="*" component={() => null} /></Router></>);
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How far the board has slid down: the clock itself shows whole seconds. */
const time = () => Number(document.querySelector<HTMLElement>('.bubbles-play')!.dataset.ms);

test('Rush: the clock starts with the first shot and stands while anything lies over the board', async () => {
  open('rush');
  expect(screen.getByText('Shoot to start the clock')).toBeTruthy();
  await wait(80);
  expect(time()).toBe(0);
  fireEvent.keyDown(window, { key: ' ' });
  await vi.waitFor(() => expect(time()).toBeGreaterThan(0));
  expect(screen.queryByText('Shoot to start the clock')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  await wait(40);
  const stood = time();
  await wait(120);
  expect(time()).toBe(stood);
  fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
  await vi.waitFor(() => expect(time()).toBeGreaterThan(stood));
});

test('Rush: Faster works as long as it is held', async () => {
  open('rush');
  const faster = screen.getByRole('button', { name: /^Faster/ });
  fireEvent.pointerDown(faster, { pointerId: 1 });
  await vi.waitFor(() => expect(time()).toBeGreaterThan(0)); // holding it starts the clock too
  expect(faster.getAttribute('aria-pressed')).toBe('true');
  fireEvent.pointerUp(faster, { pointerId: 1 });
  expect(faster.getAttribute('aria-pressed')).toBe('false');
});

test('Rush: the end of a run shows its time, the best one and the way to the leaderboard', async () => {
  arcade.recordRush(3_600_000);
  open('rush');
  fireEvent.keyDown(window, { key: ' ' });
  await vi.waitFor(() => expect(time()).toBeGreaterThan(0));
  run.lost = true;
  const dialog = await screen.findByRole('dialog', {}, { timeout: 2000 });
  expect(dialog.textContent).toContain('Run over');
  expect(dialog.querySelector('.ui-win-big')!.textContent).toBe('0:00');
  expect(dialog.textContent).toContain('Your best is 1:00:00');
  expect(screen.getByRole('button', { name: /Leaderboard/ })).toBeTruthy();
  run.lost = false;
  fireEvent.click(screen.getByRole('button', { name: 'Run again' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(time()).toBe(0);
});

test('Zen: a new board asks first only when the one in play is under way', async () => {
  open('zen');
  const newBoard = async () => { fireEvent.click(screen.getByRole('button', { name: 'More' })); fireEvent.click(await screen.findByRole('button', { name: 'New board' })); };
  await newBoard();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  fireEvent.keyDown(window, { key: ' ' });
  await vi.waitFor(() => expect(arcade.zenBoard()).not.toBeNull());
  await newBoard();
  expect((await screen.findByRole('alertdialog')).textContent).toContain('Start a new board?');
  fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
  await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(arcade.zenBoard()).not.toBeNull();
  await newBoard();
  await screen.findByRole('alertdialog');
  fireEvent.click(screen.getByRole('button', { name: 'New board' }));
  await vi.waitFor(() => expect(arcade.zenBoard()).toBeNull());
});
