// The frame round the comb: what pauses it, what a tip and a mistake say, and the win. The comb itself is not drawn here.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { parse } from '../core/rules.js';
import { techniquesOf } from '../core/tips.js';
import { LEVELS } from '../levels';
import { featuresOn } from './features-on';
import { exampleKey, examplesFor } from './guide-scenes.js';
import { setClicksSwapped, setTouchSwitch } from '../../shared/prefs';
import { setTesting } from '../../crates/state/testing';
import { progress } from '../state/progress';
import { save } from '../state/save';
import { reloadAccount } from '../../shared/account';
import { about, closeFeedback, refreshFeedback } from '../../shared/feedback';
import { Dialog } from '../../shared/ui/Dialog';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs
const drawn = vi.hoisted(() => ({ hit: null as unknown, hidden: false, tip: null as null | { wrong?: boolean }, ring: null as number | null, dressed: 0, hints: new Set<string>() }));
vi.mock('./renderer.js', async (all) => ({
  ...(await all<object>()),
  createRenderer: () => new Proxy({
    hitAt: () => drawn.hit, setHidden: (h: boolean) => { drawn.hidden = h; }, setTip: (v: null) => { drawn.tip = v; }, setRing: (c: number | null) => { drawn.ring = c; },
    toggleHint: (k: string) => { const on = !drawn.hints.has(k); if (on) drawn.hints.add(k); else drawn.hints.delete(k); return on; }, clearHints: () => drawn.hints.clear(), dress: () => { drawn.dressed++; },
    signBox: () => ({ left: 10, top: 700, right: 120, bottom: 748 }), tipBoxes: () => [], behind: () => false,
  } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) }),
}));
const { Game } = await import('./Game');

const def = LEVELS[0], board = parse(def);
let touch = true, both = false; // both: a mouse first, and a screen that can be touched
vi.stubGlobal('matchMedia', (q: string) => ({ matches: (q.includes('coarse') && touch) || (q.includes('any-pointer') && both), addEventListener() {}, removeEventListener() {} }));
watchLayout();
const size = (w: number, h: number, t: boolean) => { touch = t; Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
beforeEach(() => {
  localStorage.clear();
  progress.clear(def.id);
  for (const f of ['basic', 'total', ...featuresOn(board, def), ...examplesFor(techniquesOf(board), () => false).map((e: { tech: string; id: string }) => exampleKey(e.tech, e.id))]) save.markSeen(f);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  Object.assign(drawn, { hit: null, hidden: false, tip: null, ring: null, dressed: 0 }); drawn.hints.clear();
  size(390, 844, true);
});
afterEach(() => { cleanup(); setTesting(false); });

const next = vi.fn();
const open = async () => {
  window.history.replaceState(null, '', '/hive/level/1');
  render(() => <Router><Route path="*" component={() => <Game def={def} kind="Level" num="1" campaign onNext={next} />} /></Router>);
  await screen.findByRole('button', { name: 'More' });
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** A tap on a cap with the mouse's left button (honey), its right one (empty). */
const say = (c: number, honey: boolean) => {
  drawn.hit = { kind: 'cell', c };
  const canvas = document.querySelector('canvas')!, at = { pointerId: 1, pointerType: 'mouse', button: honey ? 0 : 2, clientX: 5, clientY: 5, isPrimary: true, bubbles: true };
  canvas.dispatchEvent(new PointerEvent('pointerdown', at));
  canvas.dispatchEvent(new PointerEvent('pointerup', at));
};
const caps = () => Array.from({ length: board.n }, (_, c) => c).filter((c) => !board.open[c]);

test('More pauses a level under way: the comb is hidden and the clock lit, until it is closed', async () => {
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  await waitFor(() => button(/^Time/));
  fireEvent.click(button(/^Time/)); // the clock is a button for fingers
  await waitFor(() => expect(drawn.hidden).toBe(true));
  expect(document.querySelector('.ui-play[data-paused]')).not.toBeNull();
  fireEvent.click(button('Resume'));
  await waitFor(() => expect(drawn.hidden).toBe(false));
  expect(document.querySelector('.ui-play[data-paused]')).toBeNull();
});

test('feedback out of More takes the comb along and keeps the level paused until it is closed', async () => {
  const says = async (enabled: boolean) => { const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ enabled })); await refreshFeedback(); f.mockRestore(); };
  await says(true);
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  await waitFor(() => button(/^Time/));
  fireEvent.click(button('More'));
  fireEvent.click(await screen.findByRole('button', { name: 'Feedback' }));
  await waitFor(() => expect(about()).not.toBeNull());
  expect(about()!.details).toContainEqual(['Level', 'Level 1']);
  expect(JSON.parse(about()!.state!)).toMatchObject({ level: { id: def.id }, mistakes: 0 });
  expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull(); // More has closed
  expect(document.querySelector('.ui-play[data-paused]')).not.toBeNull();
  closeFeedback();
  await waitFor(() => expect(document.querySelector('.ui-play[data-paused]')).toBeNull());
  await says(false);
});

test('while clues are lit, one button turns them all off', async () => {
  await open();
  const press = (hit: unknown) => { drawn.hit = hit; const canvas = document.querySelector('canvas')!, at = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 5, clientY: 5, isPrimary: true, bubbles: true }; canvas.dispatchEvent(new PointerEvent('pointerdown', at)); canvas.dispatchEvent(new PointerEvent('pointerup', at)); };
  const clear = () => screen.queryByRole('button', { name: 'Turn off all highlights' });
  expect(clear()).toBeNull();
  press({ kind: 'sign' }); press({ kind: 'line', i: 0 });
  expect([...drawn.hints]).toEqual(['t', 'l0']);
  press({ kind: 'line', i: 0 });
  expect(clear()).not.toBeNull(); // one is still lit
  press({ kind: 'line', i: 0 });
  fireEvent.click(clear()!);
  expect(drawn.hints.size).toBe(0);
  expect(clear()).toBeNull();
  press({ kind: 'sign' }); fireEvent.keyDown(window, { key: 'c' });
  expect(drawn.hints.size).toBe(0);
});

test('the switch goes over as the finger comes down, however fast, but not twice in one touch', async () => {
  await open();
  const it = screen.getByRole('switch'), empty = () => it.getAttribute('aria-checked') === 'true';
  let now = 5000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const down = (after: number) => { now += after; fireEvent.pointerDown(it, { pointerId: 1, pointerType: 'touch', button: 0 }); return empty(); };
  expect([down(0), down(110), down(110), down(110)]).toEqual([true, false, true, false]); // no click has come yet
  expect(down(30)).toBe(false); // a finger that trembles
  fireEvent.click(it, { detail: 1 }); // the click of a touch already heard
  expect(empty()).toBe(false);
  fireEvent.click(it, { detail: 0 }); // the keyboard's
  expect(empty()).toBe(true);
});

test('More says what counts: 3 stars, Swift, the caps left', async () => {
  await open();
  fireEvent.click(button('More'));
  const drawer = within(screen.getByRole('dialog'));
  drawer.getByText(/^(at most .* mistakes?|no mistake)$/);
  drawer.getByText('Swift');
  expect(drawer.getByText('Caps left').parentElement!.textContent).toContain(String(caps().length));
});

test('a level with progress opens paused: with the drawer for fingers, with Resume on a desktop', async () => {
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  cleanup();
  size(1440, 900, false);
  await open();
  await waitFor(() => expect(drawn.hidden).toBe(true));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: /^Resume/ })[0]);
  await waitFor(() => expect(drawn.hidden).toBe(false));
  cleanup();
  size(390, 844, true);
  await open();
  await screen.findByRole('dialog');
});

test('on a desktop P pauses and goes on, and Restart asks first', async () => {
  size(1440, 900, false);
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  fireEvent.keyDown(window, { key: 'p' });
  await waitFor(() => expect(drawn.hidden).toBe(true));
  fireEvent.keyDown(window, { key: 'p' });
  await waitFor(() => expect(drawn.hidden).toBe(false));
  fireEvent.click(button(/^Restart/));
  button(/^Sure\?/);
  fireEvent.click(button(/^Sure\?/));
  await waitFor(() => expect((button(/^Pause/) as HTMLButtonElement).disabled).toBe(true)); // nothing under way any more
});

test('a mistake is explained until it is hidden', async () => {
  await open();
  say(caps()[0], !board.honey[caps()[0]]);
  await screen.findByText(/This cap (holds honey|is empty)\./);
  expect(drawn.tip?.wrong).toBe(true);
  fireEvent.click(await screen.findByRole('button', { name: 'Hide' }));
  expect(screen.queryByText(/This cap/)).toBeNull();
  expect(drawn.tip).toBeNull();
});

test('Understood closes the words of a tip, its highlight stays; Tip hides both and shows both again', async () => {
  setTesting(true);
  await open();
  fireEvent.click(button(/^Tip/));
  fireEvent.click(await screen.findByRole('button', { name: 'Understood' }));
  expect(screen.queryByRole('button', { name: 'Understood' })).toBeNull();
  expect(drawn.tip).not.toBeNull();
  fireEvent.click(button(/^Tip/));
  expect(drawn.tip).toBeNull();
  fireEvent.click(button(/^Tip/));
  fireEvent.click(await screen.findByRole('button', { name: 'Understood' }));
  expect(drawn.tip).not.toBeNull();
  fireEvent.click(button('Turn off all highlights')); // as good as Tip for ending the highlight
  expect(drawn.tip).toBeNull();
  expect(screen.queryByRole('button', { name: 'Turn off all highlights' })).toBeNull();
});

test('the win: mistakes, what 3 stars take, the time against the target, and the way on', async () => {
  await open();
  for (const c of caps()) say(c, !!board.honey[c]);
  const win = within(await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 3000 }));
  win.getByText('mistakes');
  expect(JSON.parse(localStorage.getItem('games.won')!)).toEqual(['/hive/level/1', '/hive']); // (without a next level's address: the way back's)
  win.getByText('time / target');
  fireEvent.click(win.getByRole('button', { name: 'Next level' }));
  expect(next).toHaveBeenCalled();
});

test('with the mouse buttons swapped the right one says honey and the left one empty; a finger keeps to the switch', async () => {
  setClicksSwapped(true);
  try {
    await open();
    for (const c of caps()) say(c, !board.honey[c]); // `say` presses the left button for true
    await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 3000 });
    expect(save.best(def.id)).toBe(0);
    cleanup();
    await open();
    drawn.hit = { kind: 'cell', c: caps().find((c) => board.honey[c]) };
    const canvas = document.querySelector('canvas')!, at = { pointerId: 1, pointerType: 'touch', button: 0, clientX: 5, clientY: 5, isPrimary: true, bubbles: true };
    canvas.dispatchEvent(new PointerEvent('pointerdown', at)); canvas.dispatchEvent(new PointerEvent('pointerup', at));
    expect(progress.load(def)!.mistakes).toBe(0); // honey, as the switch says
  } finally { setClicksSwapped(false); }
});

test('with a mouse the switch is there only if the screen can be touched too, and not when the settings turn it off', async () => {
  size(1440, 900, false);
  await open();
  expect(screen.queryByRole('switch')).toBeNull();
  cleanup();
  both = true;
  try {
    await open();
    fireEvent.pointerDown(screen.getByRole('switch'), { button: 0 });
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    drawn.hit = { kind: 'cell', c: caps().find((c) => !board.honey[c]) };
    const canvas = document.querySelector('canvas')!, at = { pointerId: 1, pointerType: 'touch', button: 0, clientX: 5, clientY: 5, isPrimary: true, bubbles: true };
    canvas.dispatchEvent(new PointerEvent('pointerdown', at)); canvas.dispatchEvent(new PointerEvent('pointerup', at));
    expect(progress.load(def)!.mistakes).toBe(0); // empty, as the switch says
    setTouchSwitch(false);
    expect(screen.queryByRole('switch')).toBeNull();
  } finally { both = false; setTouchSwitch(true); }
});

test('signed in, the win goes to the server before the results of others are asked for', async () => {
  localStorage.setItem('games.account.providers', '["google"]');
  localStorage.setItem('games.account', '[{"provider":"google"}]');
  reloadAccount();
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).startsWith('/api/hive/')) calls.push(init?.method === 'POST' && String(init.body).includes(`"${def.id}"`) ? 'win' : String(url));
    return Response.json({ solved: 1, entries: [], me: null });
  }));
  await open();
  for (const c of caps()) say(c, !!board.honey[c]);
  await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 3000 });
  await waitFor(() => expect(calls).toEqual(['win', `/api/hive/levels/${def.id}/results`]));
});

test('the keys do nothing beneath a dialog of the app itself', async () => {
  size(1440, 900, false);
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  const notice = render(() => <Dialog label="Beta">Beta</Dialog>); // the beta's notice, the sound setup, …
  try {
    fireEvent.keyDown(window, { key: 'p' });
    expect(button(/^Pause/).getAttribute('aria-pressed')).toBe('false');
  } finally { notice.unmount(); }
  fireEvent.keyDown(window, { key: 'p' });
  expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.getAttribute('aria-label'))).toEqual(['Resume']);
});

test('a key held down works once: Escape that closed More does not pause, R does not say Sure to itself', async () => {
  size(1440, 900, false);
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  fireEvent.click(button('More'));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape', repeat: true });
  fireEvent.keyDown(window, { key: 'p', repeat: true });
  expect(button(/^Pause/).getAttribute('aria-pressed')).toBe('false');
  fireEvent.keyDown(window, { key: 'r' });
  fireEvent.keyDown(window, { key: 'r', repeat: true });
  button(/^Sure\?/); // it still asks
});

test('back from the settings the board is dressed anew: an outfit or the holiday switch may have changed', async () => {
  await open();
  fireEvent.click(button('More'));
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  const settings = await screen.findByRole('dialog');
  expect(drawn.dressed).toBe(0);
  fireEvent.keyDown(settings, { key: 'Escape' });
  await waitFor(() => expect(drawn.dressed).toBe(1));
});

test('a paused window that gets too narrow for the desktop keeps its Resume', async () => {
  size(1440, 900, false);
  await open();
  say(caps()[0], !!board.honey[caps()[0]]);
  fireEvent.keyDown(window, { key: 'p' });
  await waitFor(() => expect(drawn.hidden).toBe(true));
  size(700, 900, false);
  await waitFor(() => expect(document.documentElement.dataset.play).not.toBe('desktop'));
  fireEvent.click(button('Resume'));
  await waitFor(() => expect(drawn.hidden).toBe(false));
});

test('while no tip is held its button counts down, and a tap says how tips come', async () => {
  await open();
  const it = button(/^Tip/) as HTMLButtonElement;
  expect(it.disabled).toBe(false);
  expect(it.querySelector('.ui-tool-count')!.textContent).toBe('0:30'); // level 1 is short: a tip every half minute
  fireEvent.click(it);
  const bubble = (await screen.findByText('Next tip in')).closest('.ui-bubble')!;
  expect(bubble.textContent).toContain('Next tip in 0:30 You get one for every 30 seconds you play. Up to 3 are kept.');
  fireEvent.click(it); // a second tap takes it away
  expect(screen.queryByText('Next tip in')).toBeNull();
});

test('a tip that is ready takes the countdown and its words away', async () => {
  progress.store(def, { open: Uint8Array.from(board.open), mistakes: 0 }, 1000, { held: 1, charge: 0, used: false });
  await open();
  fireEvent.click(button('Resume'));
  expect(button(/^Tip/).querySelector('.ui-tool-count')!.textContent).toBe('1');
});

test('all honey found and caps left: a card says so, and the switch goes to empty; the next cap takes the card away', async () => {
  await open();
  for (const c of caps().filter((c) => board.honey[c])) { expect(screen.queryByText('You found all the honey!')).toBeNull(); say(c, true); }
  await screen.findByText('You found all the honey!');
  expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  // a finger that wanted to switch itself does not put it back to honey: there is none left to say
  const stays = () => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  fireEvent.pointerDown(screen.getByRole('switch'), { button: 0 });
  stays();
  fireEvent.keyDown(window, { key: ' ' });
  stays();
  const rest = caps().filter((c) => !board.honey[c]);
  expect(rest.length).toBeGreaterThan(1);
  say(rest[0], false);
  await waitFor(() => expect(screen.queryByText('You found all the honey!')).toBeNull());
  fireEvent.click(button('More')); // starting over, it says honey again
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Restart/ }));
  fireEvent.click(await screen.findByRole('button', { name: /^Sure\?/ }));
  await waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false'));
  fireEvent.keyDown(window, { key: ' ' }); // and it can be switched again
  expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
});

test('the very first level opens with three cards; a technique waits for the next level', async () => {
  const seen = vi.spyOn(save, 'seen').mockReturnValue(false), marked = vi.spyOn(save, 'markSeen');
  try {
    await open();
    await screen.findByText('How to play · Basics · 1 of 3');
    fireEvent.click(button('Skip'));
    expect(marked.mock.calls.map(([k]) => k)).toEqual(['basic']);
  } finally { seen.mockRestore(); marked.mockRestore(); }
});

test('with the keyboard: arrows choose a cap, H says honey, E says empty; the mouse takes the ring away', async () => {
  size(1440, 900, false);
  await open();
  const key = (k: string) => fireEvent.keyDown(window, { key: k });
  key('h'); // nothing is chosen yet
  expect([drawn.ring, button(/^Restart/) && document.querySelector('.ui-value-number .ui-fixed-text')!.textContent]).toEqual([null, '0']);
  key('ArrowRight');
  const first = drawn.ring!;
  expect(caps()).toContain(first);
  key(board.honey[first] ? 'h' : 'e'); // right: it opens, and the ring stays there for the next step
  expect(drawn.ring).toBe(first);
  key('ArrowDown');
  const second = drawn.ring!;
  expect(second).not.toBe(first);
  key(board.honey[second] ? 'E' : 'H'); // wrong
  await screen.findByText(/This cap (holds honey|is empty)\./);
  document.querySelector('canvas')!.dispatchEvent(Object.assign(new MouseEvent('pointermove', { bubbles: true, movementX: 3 } as MouseEventInit), { pointerType: 'mouse' }));
  expect(drawn.ring).toBeNull();
});

test('how tips come is not asked for while the level is paused, and goes when it is', async () => {
  size(1440, 900, false);
  await open();
  fireEvent.click(button(/^Tip/));
  await screen.findByText('Next tip in');
  say(caps()[0], !!board.honey[caps()[0]]);
  fireEvent.keyDown(window, { key: 'p' });
  await waitFor(() => expect(drawn.hidden).toBe(true));
  expect((button(/^Tip/) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.keyDown(window, { key: 't' });
  fireEvent.keyDown(window, { key: 'p' });
  await waitFor(() => expect(drawn.hidden).toBe(false));
  expect(screen.queryByText('Next tip in')).toBeNull();
});
