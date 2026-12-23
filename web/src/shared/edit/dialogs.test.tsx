import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Shared } from './editor';
import { GenerateDialog, type GenerateOf, type GenerateOptions } from './GenerateDialog';
import type { Job } from '../hub/MakeLevel';
import { Hint } from './Hint';
import { HowTo } from './HowTo';
import { ShareDialog, ShareOwn } from './ShareDialog';
import { SolutionPlayer } from './SolutionPlayer';

const account = vi.hoisted(() => ({ signedIn: true, providers: ['google'] as string[] }));
vi.mock('../account', async (load) => ({ ...(await load<typeof import('../account')>()), signInEnabled: () => true, signedIn: () => account.signedIn, providers: () => account.providers }));

beforeEach(() => { account.signedIn = true; account.providers = ['google']; });
afterEach(() => { localStorage.clear(); vi.useRealTimers(); });
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const settled = () => new Promise((r) => setTimeout(r));

// ---- Share ----
function share(o: { name?: string; author?: string } = {}) {
  const ends: ((r: Shared) => void)[] = [], onShare = vi.fn((_: string) => new Promise<Shared>((done) => { ends.push(done); })), onClose = vi.fn(), address = vi.fn(() => '/crates/editor/new1');
  const [name, setName] = createSignal(o.name ?? 'Cellar');
  render(() => <ShareDialog name={name()} onName={setName} picture={() => <i />} authorKey="test.author" author={o.author} onShare={onShare} address={address} onClose={onClose} />);
  return { ends, onShare, onClose, address, name };
}

test('sharing says it is under way and can not be pressed twice', async () => {
  const s = share({ author: 'Ann' });
  fireEvent.input(screen.getByRole('textbox', { name: 'Name of the level' }), { target: { value: 'Attic' } });
  fireEvent.click(button('Share for good'));
  expect(button('Sharing…').disabled).toBe(true);
  fireEvent.click(button('Sharing…'));
  expect([s.name(), s.onShare.mock.calls, localStorage.getItem('test.author')]).toEqual(['Attic', [['Ann']], 'Ann']);
  s.ends[0]('ok');
  await settled();
  expect(s.onClose).toHaveBeenCalledTimes(1);
});

test('without a connection it stays open with all that was typed and offers to try again', async () => {
  const s = share();
  fireEvent.input(screen.getByRole('textbox', { name: /^Your name/ }), { target: { value: ' Bo ' } });
  fireEvent.click(button('Share for good'));
  s.ends[0]('offline');
  expect((await screen.findByRole('alert')).textContent).toBe('No connection to the server. Your level is still here.');
  expect([s.onClose.mock.calls.length, screen.getByRole<HTMLInputElement>('textbox', { name: /^Your name/ }).value]).toEqual([0, ' Bo ']);
  fireEvent.click(button('Try again'));
  expect(s.onShare.mock.calls).toEqual([['Bo'], ['Bo']]);
});

test('a level without a name waits for one', () => {
  const s = share({ name: '' });
  expect(button('Share for good').disabled).toBe(true);
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name of the level' }), { key: 'Enter' });
  expect(s.onShare).not.toHaveBeenCalled();
});

test('signed out it offers to sign in, which saves the level and comes back to it', () => {
  account.signedIn = false;
  const s = share();
  expect(screen.queryByRole('textbox')).toBeNull();
  const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Sign in' });
  expect(s.address).not.toHaveBeenCalled();
  link.addEventListener('click', (e) => e.preventDefault()); // jsdom goes nowhere
  fireEvent.click(link);
  expect(link.getAttribute('href')).toBe(`/api/auth/google/login?return=${encodeURIComponent('/crates/editor/new1')}`);
});

test('from the Workshop the name typed goes to the level as it is at that moment', async () => {
  let kept = { id: 'a', name: 'Alley', rows: 'old' };
  const rename = vi.fn((l: typeof kept, name: string) => { kept = { ...l, name }; }), publish = vi.fn(async () => 'ok' as const), close = vi.fn();
  render(() => <ShareOwn game="crates" level={kept} picture={() => <i />} find={() => kept} rename={rename} publish={publish} onClose={close} />);
  kept = { ...kept, rows: 'new' }; // the sync, while the question is open
  fireEvent.input(screen.getByRole('textbox', { name: 'Name of the level' }), { target: { value: ' Attic ' } });
  fireEvent.click(button('Share for good'));
  await settled();
  expect([kept, publish.mock.calls.length, close.mock.calls.length]).toEqual([{ id: 'a', name: 'Attic', rows: 'new' }, 1, 1]);
});

test('a session that has ended on the server offers it too', async () => {
  const s = share();
  account.providers = ['google', 'github'];
  fireEvent.click(button('Share for good'));
  s.ends[0]('signin');
  expect(await screen.findAllByRole('link')).toHaveLength(2);
});

test('several ways to sign in stand together, Cancel after them', () => {
  account.signedIn = false; account.providers = ['google', 'microsoft', 'apple', 'github'];
  share();
  const all = [...document.querySelectorAll('.ui-dialog-actions > *')];
  expect([all.slice(0, 4).every((x) => x.tagName === 'A'), all.length, all[4].textContent]).toEqual([true, 5, 'Cancel']);
});

// ---- Generate ----
const OF: GenerateOf = { tiers: ['Easy', 'Medium', 'Hard'], sizes: ['Small', 'Large'], features: { title: 'Features', items: [{ id: 'ice', name: 'Ice' }, { id: 'laser', name: 'Lasers' }] }, pictures: () => ({}) };
function generate() {
  const ends: ((r: string | null) => void)[] = [], cancel = vi.fn(), onDone = vi.fn(), onClose = vi.fn();
  const make = vi.fn((_: GenerateOptions): Job<string> => ({ promise: new Promise((done) => { ends.push(done); }), cancel }));
  const [value, setValue] = createSignal<GenerateOptions>({ mode: 'mix', off: [], pick: [], size: [0, 1], range: [0, 1] });
  const view = render(() => <GenerateDialog of={OF} value={value()} onValue={setValue} make={make} onDone={onDone} onClose={onClose} />);
  return { ends, cancel, make, onDone, onClose, value, view };
}

test('a level is made with the options chosen and handed over once', async () => {
  const g = generate();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ice' }));
  expect(screen.getByText('1 of 2 may come')).toBeTruthy();
  fireEvent.click(button('Generate'));
  expect(g.make.mock.calls[0][0]).toMatchObject({ mode: 'mix', off: ['ice'], range: [0, 1] });
  expect(screen.getByRole('dialog', { name: 'Making a level…' })).toBeTruthy();
  g.ends[0]('level');
  await settled();
  expect(g.onDone.mock.calls).toEqual([['level']]);
  g.view.unmount();
  expect(g.cancel).not.toHaveBeenCalled();
});

test('each way keeps its own choice', () => {
  const g = generate();
  fireEvent.click(button('None'));
  fireEvent.click(screen.getByRole('radio', { name: 'Only my pick' }));
  expect(screen.getByText('Nothing picked')).toBeTruthy();
  fireEvent.click(button('All'));
  expect(g.value()).toMatchObject({ mode: 'pick', off: ['ice', 'laser'], pick: ['ice', 'laser'] });
});

test('Cancel stops the work, and what still comes of it is dropped', async () => {
  const g = generate();
  fireEvent.click(button('Generate'));
  fireEvent.click(button('Cancel'));
  g.ends[0]('level');
  await settled();
  expect([g.cancel.mock.calls.length, g.onClose.mock.calls.length, g.onDone.mock.calls.length]).toEqual([1, 1, 0]);
});

test('when none was found one can try again or change the options', async () => {
  const g = generate();
  fireEvent.click(button('Generate'));
  g.ends[0](null);
  await screen.findByRole('dialog', { name: 'No level found' });
  fireEvent.click(button('Try again'));
  g.ends[1](null);
  await screen.findByRole('dialog', { name: 'No level found' });
  fireEvent.click(button('Options'));
  expect(screen.getByRole('dialog', { name: 'Generate a level' })).toBeTruthy();
  expect(g.make).toHaveBeenCalledTimes(2);
});

// ---- the solution, How it works, a hint ----
function solution(at = 0) {
  const [now, setNow] = createSignal(at), onClose = vi.fn();
  render(() => <SolutionPlayer moves={3} at={now()} onAt={setNow} detail="1 push" onClose={onClose} />);
  return { now, onClose };
}

test('the solution plays to its end and starts again from there', () => {
  vi.useFakeTimers();
  const s = solution(2);
  expect(screen.getByText('Move 2 of 3')).toBeTruthy();
  fireEvent.click(button('Play'));
  vi.advanceTimersByTime(300);
  expect(s.now()).toBe(3);
  vi.advanceTimersByTime(2000);
  fireEvent.click(button('Play'));
  expect(s.now()).toBe(0);
  fireEvent.click(button('Pause'));
  vi.advanceTimersByTime(2000);
  expect(s.now()).toBe(0);
});

test('arrows, Home, End and the slider go to a move, never past the ends', () => {
  const s = solution();
  const key = (k: string, on: Element = document.body) => { fireEvent.keyDown(on, { key: k }); return s.now(); };
  expect([key('ArrowLeft'), key('ArrowRight'), key('End'), key('ArrowRight'), key('Home')]).toEqual([0, 1, 3, 3, 0]);
  const slider = screen.getByRole('slider', { name: 'Move of the solution' });
  expect(key('ArrowRight', slider)).toBe(1); // one press is one move there too
  fireEvent.input(slider, { target: { value: '2' } });
  expect(s.now()).toBe(2);
});

test('How it works goes card by card and is remembered', () => {
  const close = vi.fn();
  render(() => <HowTo seen="test.how" onClose={close} cards={[{ scene: () => <i />, text: 'First' }, { scene: () => <i />, text: 'Second' }]} />);
  fireEvent.click(button('Next'));
  expect(screen.getByText('Second')).toBeTruthy();
  fireEvent.click(button('Card 1 of 2'));
  expect(screen.getByText('First')).toBeTruthy();
  fireEvent.click(button('Next')); fireEvent.click(button('Got it'));
  expect([close.mock.calls.length, localStorage.getItem('test.how')]).toEqual([1, '1']);
});

test('a hint goes for good once the player did what it says', () => {
  const [done, setDone] = createSignal(false), box = vi.fn();
  const view = render(() => <Hint id="test.hint" done={done()} ref={box}>Tap a dot.</Hint>);
  expect(box).toHaveBeenLastCalledWith(expect.any(HTMLElement));
  setDone(true);
  expect([screen.queryByText('Tap a dot.'), box.mock.lastCall, localStorage.getItem('test.hint')]).toEqual([null, [null], '1']);
  view.unmount();
});

test('a hint that was closed does not come back', () => {
  const view = render(() => <Hint id="test.hint">Tap a dot.</Hint>);
  fireEvent.click(button('Close message'));
  expect(screen.queryByText('Tap a dot.')).toBeNull();
  view.unmount();
  render(() => <Hint id="test.hint">Tap a dot.</Hint>);
  expect(screen.queryByText('Tap a dot.')).toBeNull();
});
