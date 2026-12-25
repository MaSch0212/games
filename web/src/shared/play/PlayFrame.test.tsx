import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal, type JSX } from 'solid-js';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { reloadAccount } from '../account';
import { lastPlayed } from '../last-played';
import { watchLayout } from '../layout';
import { setLeftHanded } from '../prefs';
import { ordinal, useOthers } from './Others';
import { PlayFrame, Tool, Value } from './PlayFrame';
import type { PlayMenuProps } from './PlayMenu';

const SIZE = { phone: [390, 844], 'phone-side': [844, 390], tablet: [820, 1180], 'tablet-side': [1180, 820], desktop: [1440, 900] } as const;
let touch = true;
const show = (l: keyof typeof SIZE) => { touch = l !== 'desktop'; Object.assign(window, { innerWidth: SIZE[l][0], innerHeight: SIZE[l][1] }); window.dispatchEvent(new Event('resize')); };
const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse') && touch, addEventListener() {}, removeEventListener() {} }));
  watchLayout();
  show('phone');
});
afterEach(() => { setLeftHanded(false); vi.unstubAllGlobals(); vi.useRealTimers(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

const RESULTS = {
  par: 64, solved: 23, me: { rank: 4, username: 'Pim', moves: 71, stars: 2, me: true },
  entries: [{ rank: 1, username: 'Robin', moves: 64, stars: 3 }, { rank: 4, username: 'Pim', moves: 71, stars: 2, me: true }],
};
const answer = (body: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })));

const restart = vi.fn(), help = vi.fn(), app = vi.fn();
function Play(props: { menu?: Partial<PlayMenuProps>; name?: string; children?: JSX.Element; open?: boolean }) {
  const [open, setOpen] = createSignal(!!props.open), [n, setN] = createSignal(0);
  const others = useOthers(() => '/api/crates/levels/x/results', { result: (r) => `${r.moves} moves` });
  return (
    <PlayFrame back={{ href: '/crates', label: 'Levels' }} level={{ kind: 'Level', name: props.name ?? '60', tier: 4, tierName: 'Expert' }}
      values={<Value name="Moves" value="3" usual="999" />} tools={<><Tool icon="lightbulb" name="Tip" count={1} keys="T" onClick={() => {}} /><Tool icon="undo-2" name="Undo" keys="Z" kind="gold" onClick={() => {}} /></>}
      bar={<Tool icon="rotate-ccw" name="Restart" keys="R" onClick={restart} />} menuOpen={open()} onMenu={setOpen}
      menu={{ goals: [{ icon: <i />, text: 'up to 66 moves' }], best: { stars: <i />, text: '71 moves' }, others, restart: { onRestart: restart, sure: () => true }, help, edit: () => {}, resume: 'Keep playing', onApp: app, ...props.menu }}>
      <button onClick={() => setN(n() + 1)}>board {n()}</button>{props.children}
    </PlayFrame>
  );
}
const open = async (props: Parameters<typeof Play>[0] = {}) => {
  render(() => <Router><Route path="*" component={() => <Play {...props} />} /></Router>);
  await screen.findByRole('button', { name: /^board/ });
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });

test('everything is there once, in every layout', async () => {
  await open();
  for (const l of Object.keys(SIZE) as (keyof typeof SIZE)[]) {
    show(l);
    expect(screen.getAllByRole('link', { name: 'Back: Levels' })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of ['More', 'Tip, 1', 'Undo']) expect(screen.getAllByRole('button', { name })).toHaveLength(1);
    expect(screen.queryAllByRole('button', { name: 'Restart' })).toHaveLength(l === 'desktop' ? 1 : 0);
  }
});

test('opening a level notes that its game was played', async () => {
  history.replaceState(null, '', '/hive/level/3');
  onTestFinished(() => { history.replaceState(null, '', '/'); localStorage.removeItem('games.last-played'); });
  const before = Date.now();
  await open();
  expect(lastPlayed().hive).toBeGreaterThanOrEqual(before);
});

test('the keys are shown where there is a keyboard', async () => {
  await open();
  expect(document.querySelector('kbd')).toBeNull();
  show('desktop');
  expect([...document.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['R', 'T', 'Z']);
});

test('a tool whose tip is on the board has a ring in place of its count', () => {
  const [on, setOn] = createSignal(false);
  render(() => <Tool icon="lightbulb" name="Tip" count={2} ring={on() ? 'violet' : undefined} onClick={() => {}} />);
  expect(button('Tip, 2').querySelector('.ui-tool-count')).toBeTruthy();
  setOn(true);
  expect(button('Tip, 2').dataset.ring).toBe('violet');
  expect(document.querySelector('.ui-tool-count')).toBeNull();
});

test('a tool whose name changes knows its other name, which is not read out', () => {
  render(() => <Tool icon="pause" name="Pause" other="Resume" onClick={() => {}} />);
  expect(button('Pause').querySelector<HTMLElement>('.ui-tool-name')!.dataset.other).toBe('Resume');
  expect(button('Pause').textContent).toBe('Pause');
});

test('the frame knows the hand', async () => {
  await open();
  const frame = document.querySelector<HTMLElement>('.ui-play')!;
  expect(frame.dataset.hand).toBe('right');
  setLeftHanded(true);
  expect(frame.dataset.hand).toBe('left');
});

test('turning the device keeps the board and an open drawer', async () => {
  answer(RESULTS);
  await open({ open: true });
  fireEvent.click(screen.getByText('board 0'));
  show('phone-side');
  expect(screen.getByText('board 1')).toBeTruthy();
  expect(screen.getByRole('dialog', { name: 'More' })).toBeTruthy();
});

test('on a phone on its side the drawer stands at the edge of the tools, with a cross to close it', async () => {
  answer(RESULTS);
  show('phone-side');
  await open({ open: true });
  const drawer = screen.getByRole('dialog', { name: 'More' });
  expect(drawer.classList.contains('ui-drawer-left')).toBe(false);
  setLeftHanded(true);
  expect(drawer.classList.contains('ui-drawer-left')).toBe(true);
  expect(drawer.querySelector('.ui-drawer-grip')).toBeNull(); // nothing to drag down
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the leaderboard is offered only where one can sign in', async () => {
  answer(RESULTS);
  await open({ open: true });
  expect(button('Achievements')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Leaderboard' })).toBeNull();
});

test('the drawer: the way back, the level in full, and what belongs to it', async () => {
  localStorage.setItem('games.account.providers', '["google"]'); reloadAccount();
  onTestFinished(() => { localStorage.removeItem('games.account.providers'); reloadAccount(); });
  answer(RESULTS);
  await open({ open: true });
  const more = within(screen.getByRole('dialog', { name: 'More' }));
  expect(more.getByRole('link', { name: 'Back: Levels' })).toBeTruthy();
  expect(more.getByText('Expert')).toBeTruthy();
  expect(more.getByText('up to 66 moves')).toBeTruthy();
  for (const name of ['Restart', 'Help', 'Edit a copy', 'Settings', 'Achievements', 'Leaderboard']) expect(more.getByRole('button', { name })).toBeTruthy();
  fireEvent.click(more.getByRole('button', { name: 'Keep playing' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('on a desktop More is a menu without what the bar has', async () => {
  answer(RESULTS);
  show('desktop');
  await open();
  fireEvent.click(button('More'));
  const more = within(screen.getByRole('dialog', { name: 'More' }));
  expect(more.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(more.queryByRole('button', { name: 'Keep playing' })).toBeNull();
  expect(more.queryByRole('link', { name: 'Back: Levels' })).toBeNull();
  fireEvent.click(more.getByRole('button', { name: 'Settings' }));
  expect(app).toHaveBeenCalledWith('settings');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the menu darkens nothing, and gets wider for how others did', async () => {
  answer(RESULTS);
  show('desktop');
  await open({ open: true });
  const menu = screen.getByRole('dialog', { name: 'More' });
  expect(document.querySelector('.ui-menu-veil')!.className).toContain('ui-menu-veil-none');
  expect(menu.style.width).toBe('318px');
  fireEvent.click(await screen.findByRole('button', { name: /4th of 23/ }));
  expect(menu.style.width).toBe('380px');
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(menu.style.width).toBe('318px');
});

test('Restart asks for three seconds', async () => {
  answer(RESULTS);
  await open({ open: true });
  vi.useFakeTimers();
  restart.mockClear();
  fireEvent.click(button('Restart'));
  expect(restart).not.toHaveBeenCalled();
  vi.advanceTimersByTime(3100);
  fireEvent.click(button('Restart')); // too late: it asks again
  expect(restart).not.toHaveBeenCalled();
  fireEvent.click(button('Sure?'));
  expect(restart).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Restart asks nothing when nothing would be lost', async () => {
  answer(RESULTS);
  restart.mockClear();
  await open({ open: true, menu: { restart: { onRestart: restart, sure: () => false } } });
  fireEvent.click(button('Restart'));
  expect(restart).toHaveBeenCalledTimes(1);
});

test('how others did: the line turns the drawer over, Escape turns it back', async () => {
  answer(RESULTS);
  await open({ open: true });
  fireEvent.click(await screen.findByRole('button', { name: /4th of 23/ }));
  expect(within(screen.getByRole('list')).getAllByRole('listitem').map((r) => r.textContent)).toEqual([expect.stringContaining('Robin'), expect.stringContaining('You')]);
  expect(screen.queryByRole('button', { name: 'Help' })).toBeNull();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(button('Help')).toBeTruthy();
  expect(document.activeElement).toBe(button(/4th of 23/));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test.each([
  [{ ...RESULTS, me: null }, true, /23 have solved it/],
  [{ ...RESULTS, me: null, solved: 1 }, true, /1 has solved it/],
  [{ par: 1, solved: 0, me: null, entries: [] }, true, /Nobody has solved it yet/],
  [{}, false, /Didn’t load/],
  [{ error: 'nothing here' }, true, /Didn’t load/],
])('the line says what there is to say', async (body, ok, text) => {
  answer(body, ok);
  await open({ open: true, menu: { best: null } });
  expect(await screen.findByRole('button', { name: text })).toBeTruthy();
});

test('without a connection the line says so', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
  await open({ open: true, menu: { best: null } });
  expect(await screen.findByRole('button', { name: /No connection/ })).toBeTruthy();
});

test('you below the first ones are still in the list', async () => {
  answer({ ...RESULTS, me: { rank: 140, username: 'Pim', moves: 171, stars: 1, me: true }, entries: [RESULTS.entries[0]] });
  await open({ open: true });
  fireEvent.click(await screen.findByRole('button', { name: /140th of 23/ }));
  expect(screen.getAllByRole('listitem').at(-1)!.textContent).toContain('171 moves');
});

test('a tool that is held works until it is let go, however that ends, and for the main button only', () => {
  const held = vi.fn();
  render(() => <Tool name="Faster" onHold={held} />);
  const faster = button('Faster');
  let gone = false;
  faster.setPointerCapture = () => { if (gone) throw new DOMException('no such pointer', 'NotFoundError'); };
  fireEvent.pointerDown(faster, { pointerId: 1, button: 2 });
  expect(held).not.toHaveBeenCalled();
  for (const end of ['pointerUp', 'pointerCancel', 'lostPointerCapture'] as const) {
    held.mockClear();
    fireEvent.pointerDown(faster, { pointerId: 1, button: 0 });
    fireEvent.pointerUp(faster, { pointerId: 2 }); // another finger
    expect(held.mock.calls).toEqual([[true]]);
    fireEvent[end](faster, { pointerId: 1 });
    expect(held.mock.calls).toEqual([[true], [false]]);
  }
  held.mockClear();
  gone = true;
  fireEvent.pointerDown(faster, { pointerId: 1, button: 0 });
  expect(held.mock.calls).toEqual([[true]]);
});

test('places', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd', '111th']);
});
