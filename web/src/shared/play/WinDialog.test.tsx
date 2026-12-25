import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { reloadAccount } from '../account';
import { watchLayout } from '../layout';
import { LostCard } from './LostCard';
import { useOthers } from './Others';
import { WinDialog, type WinProps } from './WinDialog';

vi.mock('../audio', async (get) => ({ ...(await get<typeof import('../audio')>()), winScreenSounds: vi.fn(() => () => {}) }));
let calm = false;
vi.stubGlobal('matchMedia', (q: string) => ({ matches: calm && q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
afterEach(() => { calm = false; vi.useRealTimers(); });

const again = vi.fn(), next = vi.fn();
const show = async (props: Partial<WinProps> = {}) => {
  // one object: Solid's own way to put props together leaves out the undefined ones
  const all: WinProps = {
    title: 'Optimal!', stars: 3, badges: { first: 'Flawless', second: 'Optimal' }, numbers: [{ value: '64', name: 'moves', count: { to: 64, text: String } }, { value: '≤ 66', name: 'for 3 stars', good: true }],
    text: 'The best.', confetti: 'crate', back: { href: '/crates', label: 'Levels' }, again, next: { name: 'Next level', onNext: next }, ...props,
  };
  render(() => <Router><Route path="*" component={() => <WinDialog {...all} />} /></Router>);
  return screen.findByRole('dialog');
};
const button = (name: string) => screen.getByRole('button', { name });

test('the way on has the focus, so Enter leads there', async () => {
  await show();
  expect(document.activeElement).toBe(button('Next level'));
  fireEvent.click(button('Next level'));
  expect(next).toHaveBeenCalledTimes(1);
  fireEvent.click(button('Again'));
  expect(again).toHaveBeenCalledTimes(1);
});

test('after the last level Again is the way on', async () => {
  await show({ next: undefined });
  expect(document.activeElement).toBe(button('Again'));
  expect(button('Again').className).toContain('ui-gold');
});

test('Escape and a tap beside it do not end it', async () => {
  await show();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  fireEvent.click(document.querySelector('.ui-veil')!);
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test.each([[3, 'gold'], [2, 'green'], [1, 'blue']])('%i stars: the title is %s', async (stars, mood) => {
  expect((await show({ stars, badges: {} })).dataset.mood).toBe(mood);
});

test('the badges keep their place, whether they come or not', async () => {
  await show({ stars: 2, badges: {} });
  expect(document.querySelector('.ui-win-badges')).toBeTruthy();
  expect(document.querySelectorAll('.ui-win-badge')).toHaveLength(0);
});

test('a tap on the badges says what they mean, and which one it was', async () => {
  const badgeRules: WinProps['badgeRules'] = [{ name: 'Flawless', text: 'Without an undo.' }, { name: 'Optimal', text: 'In the fewest moves.' }];
  await show({ badges: { first: 'Flawless' }, badgeRules });
  fireEvent.click(button('Flawless: What the badges mean'));
  const rows = [...document.querySelectorAll('.ui-win-rules li')].map((li) => li.textContent);
  expect(rows).toEqual(['Flawless EarnedWithout an undo.', 'OptimalIn the fewest moves.']);
  fireEvent.click([...screen.getAllByRole('button', { name: 'Close' })].at(-1)!);
  expect(document.querySelector('.ui-win-rules')).toBeNull();
  expect(document.querySelector('.ui-win')).toBeTruthy();
});

test('solved with a tip: silver, no rays, no badges, and it says so', async () => {
  await show({ tip: true });
  expect(screen.getByRole('img', { name: '3 of 3 stars, with a tip' })).toBeTruthy();
  expect(document.querySelectorAll('.ui-win-rays, .ui-win-badge')).toHaveLength(0);
  expect(screen.getByText('Solved with a tip')).toBeTruthy();
});

test('with reduced motion the end result is there at once', async () => {
  calm = true;
  await show();
  expect(screen.getByText('64')).toBeTruthy();
});

test('a run without stars shows its time in large', async () => {
  await show({ stars: undefined, big: '3:27', numbers: [] });
  expect(screen.getByText('3:27')).toBeTruthy();
  expect(document.querySelector('.ui-win-badges, .ui-stars')).toBeNull();
});

test('a lost level: Try again has the focus, Undo is there', () => {
  const undo = vi.fn(), retry = vi.fn();
  render(() => <LostCard title="Out of shots" text="30 are left." undo={undo} again={retry} />);
  expect(screen.getByRole('alert').textContent).toContain('Out of shots');
  expect(document.activeElement).toBe(button('Try again'));
  fireEvent.click(button('Undo last shot'));
  expect([undo.mock.calls.length, retry.mock.calls.length]).toEqual([1, 0]);
});

test('with a keyboard the buttons say their keys: Enter for the main one, Z for the way back', async () => {
  const was = [innerWidth, innerHeight];
  const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
  watchLayout();
  size(1440, 900);
  const { unmount } = render(() => <LostCard title="Out of shots" text="30 are left." undo={() => {}} again={() => {}} />);
  const key = (name: string) => button(name).querySelector('kbd')?.textContent;
  expect([key('Try again'), key('Undo last shot')]).toEqual(['Enter', 'Z']);
  size(390, 844);
  expect(document.querySelector('kbd')).toBeNull();
  unmount();
  size(1440, 900);
  await show();
  expect([key('Next level'), key('Again')]).toEqual(['Enter', undefined]);
  size(was[0], was[1]);
});

/** The win dialog of a level whose results are fetched, for a player who is signed in or not; `sync` ends with `done` or `fail`. */
async function withOthers(signedIn: boolean) {
  if (signedIn) {
    localStorage.setItem('games.account.providers', '["google"]');
    localStorage.setItem('games.account', '[{"provider":"google"}]');
    reloadAccount();
  }
  const asked = vi.fn(async () => Response.json({ par: 64, solved: 23, entries: [], me: { rank: 4, username: 'Pim', stars: 3, me: true } }));
  vi.stubGlobal('fetch', asked);
  let done!: () => void, fail!: (e: Error) => void;
  const now = vi.fn(() => new Promise<void>((y, n) => { done = y; fail = n; }));
  await show({ others: useOthers(() => '/results', { result: () => '' }, { now }) });
  return { asked, now, done: () => done(), fail: () => fail(new Error('no')) };
}

test('how others did waits until the win has reached the server, so the own place is in it', async () => {
  const { asked, now, done } = await withOthers(true);
  expect(now).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /How others did/ })); // the list waits with it
  await Promise.resolve();
  expect(asked).not.toHaveBeenCalled();
  done();
  await vi.waitFor(() => expect(screen.getByRole('listitem').textContent).toContain('You'));
  expect(asked).toHaveBeenCalledTimes(1);
});

test('a sync that fails does not keep the results back', async () => {
  const { asked, fail } = await withOthers(true);
  fail();
  await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(1));
});

test('nor does one that takes long', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  const { asked } = await withOthers(true);
  await vi.advanceTimersByTimeAsync(3000);
  expect(asked).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1100);
  expect(asked).toHaveBeenCalledTimes(1);
});

test('a player who is not signed in waits for nothing', async () => {
  const { asked, now } = await withOthers(false);
  expect(asked).toHaveBeenCalledTimes(1);
  expect(now).not.toHaveBeenCalled();
});
