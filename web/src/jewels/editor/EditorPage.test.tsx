import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import type { CheckResult } from '../state/checker';
import { mine, type Layout } from '../state/mine';
import { EditorPage } from './EditorPage';

// a board of 8 columns whose cells are 10 px wide and high
vi.mock('../game/renderer.js', async (load) => ({
  ...(await load<object>()),
  createRenderer: () => ({ load() {}, destroy() {}, cellAt: (x: number, y: number) => (x >= 80 || y >= 80 ? -1 : Math.floor(y / 10) * 8 + Math.floor(x / 10)) }),
}));
const checker = vi.hoisted(() => ({ result: null as unknown, known: undefined as unknown }));
vi.mock('../state/checker', async (load) => ({ ...(await load<object>()), knownCheck: () => checker.known, check: () => Promise.resolve(checker.result) }));
vi.mock('../../shared/account', async (load) => ({ ...(await load<object>()), signInEnabled: () => true, signedIn: () => true, username: () => 'Ann' }));

const OK: CheckResult = { status: 'ok', moves: 14, craft: 2, stars: [1, 900, 1200], tier: 2, label: 'Medium', features: [], solution: [{ kind: 'swap', a: 0, b: 1 }] };
const ROW = '*.'.repeat(8), LEVEL: Layout = { rows: Array(8).fill(ROW), colors: 6, seed: 7, goals: { points: 1500 } };
const was = [innerWidth, innerHeight];
beforeEach(() => {
  checker.result = OK; checker.known = undefined;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('games.jewels.editorTips', '1');
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
});
afterEach(() => {
  for (const l of mine.list()) mine.remove(l.id);
  localStorage.clear();
  vi.unstubAllGlobals();
  Object.assign(window, { innerWidth: was[0], innerHeight: was[1] });
});

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const slide = (name: string, ...to: number[]) => { const el = screen.getByRole('slider', { name }); for (const value of to) fireEvent.input(el, { target: { value } }); fireEvent.change(el); };
const save = () => { fireEvent.click(button(/^Save/)); return mine.list()[0]; };
const undo = () => fireEvent.click(button(/^Undo/));
const open = async (level = LEVEL) => {
  const { id } = mine.create('Gem alley', level);
  window.history.replaceState(null, '', `/jewels/editor/${id}`);
  render(() => <Router><Route path="/jewels/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
  await screen.findByRole('img', { name: 'The board of the level' });
  return { id };
};
const fire = (type: string, x: number, y: number, o: { button?: number; buttons?: number } = {}) => {
  const e = new MouseEvent(`pointer${type}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: o.button ?? 0, buttons: o.buttons ?? 1 });
  for (const [k, v] of Object.entries({ pointerId: 1, pointerType: 'mouse' })) Object.defineProperty(e, k, { value: v });
  document.querySelector('.jewels-edit')!.dispatchEvent(e);
};
const line = (y: number, from: number, to: number, o = {}) => { fire('down', from * 10 + 5, y * 10 + 5, o); fire('move', to * 10 + 5, y * 10 + 5, o); fire('up', to * 10 + 5, y * 10 + 5, { ...o, buttons: 0 }); };

test('a line of jewels is one step for Undo, also when it is drawn fast', async () => {
  await open();
  pick('Drops');
  line(2, 0, 5);
  expect(save().rows[2]).toBe('b.'.repeat(6) + '*.*.');
  undo();
  expect(save().rows).toEqual(LEVEL.rows);
});

test('a stroke that begins on a stone makes it harder, and all it passes the same', async () => {
  await open();
  pick('Stone');
  line(3, 0, 0);
  line(3, 0, 2);
  expect(save().rows[3]).toBe('S2S2S2' + '*.'.repeat(5));
});

test('the right button erases, and a press beside the board draws nothing', async () => {
  await open({ ...LEVEL, rows: ['a.K.S2b.*.*.*.*.', ...LEVEL.rows.slice(1)], frost: ['11000000', ...Array(7).fill('00000000')] });
  line(0, 0, 1, { button: 2, buttons: 2 });
  expect([save().rows[0], mine.list()[0].frost]).toEqual(['*.*.S2b.*.*.*.*.', undefined]);
  fire('down', 85, 5); fire('up', 85, 5, { buttons: 0 });
  expect(button(/^Save/).disabled).toBe(true);
});

test('goals, size and kinds of jewels are steps for Undo, a dragged slider a single one', async () => {
  await open();
  slide('Points', 1600, 1800, 2000);
  slide('Hearts', 12);
  slide('Columns', 7, 5, 6);
  slide('Kinds of jewels', 4);
  fireEvent.click(screen.getByRole('switch', { name: 'Melt all the frost' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Turn' }));
  expect(save()).toMatchObject({ rows: Array(8).fill('*.'.repeat(6)), colors: 4, turn: true, goals: { points: 2000, collect: { a: 12 }, frost: true } });
  expect(screen.queryByRole('radio', { name: 'Triangles' })).toBeNull();
  for (let i = 0; i < 5; i++) undo();
  expect(save().goals).toEqual({ points: 2000 });
  undo();
  expect(mine.list()[0].goals && save().goals).toEqual(LEVEL.goals);
});

test('a slider dragged back to where it was leaves no step under way', async () => {
  await open();
  pick('Drops');
  line(0, 0, 0);
  const el = screen.getByRole('slider', { name: 'Points' });
  fireEvent.input(el, { target: { value: 1700 } }); fireEvent.input(el, { target: { value: 1500 } });
  fireEvent.pointerUp(el);
  undo();
  expect(button(/^Undo/).disabled).toBe(true);
});

test('a puzzle has its own tools and no goals to choose', async () => {
  await open();
  pick('Ember');
  fireEvent.click(screen.getByRole('radio', { name: 'Puzzle' }));
  expect([screen.queryByRole('radio', { name: 'Ember' }), screen.queryByRole('slider', { name: 'Points' })]).toEqual([null, null]);
  expect(screen.getByRole('radio', { name: 'Hearts' }).getAttribute('aria-checked')).toBe('true');
  line(7, 0, 1);
  expect(save()).toMatchObject({ rows: [...Array(7).fill('__'.repeat(8)), 'a.a.' + '__'.repeat(6)], goals: { clear: true } });
});

test('Clear and Shuffle jewels are steps for Undo', async () => {
  await open({ ...LEVEL, rows: ['a.'.repeat(1) + '*.'.repeat(7), ...LEVEL.rows.slice(1)] });
  const more = (name: string) => { fireEvent.click(button(/^More/)); fireEvent.click(screen.getByRole('menuitem', { name })); };
  more('Clear'); more('Shuffle jewels');
  expect([save().rows, mine.list()[0].seed === 7]).toEqual([LEVEL.rows, false]);
  undo(); undo();
  expect(save()).toMatchObject({ rows: ['a.' + '*.'.repeat(7), ...LEVEL.rows.slice(1)], seed: 7 });
});

test('a level that can be won can be played, and its check is kept with it, solution included', async () => {
  const { id } = await open();
  expect(button(/^Play/).disabled).toBe(true);
  await vi.waitFor(() => expect(button(/^Play/).disabled).toBe(false), 3000);
  expect(mine.find(id)!.check).toEqual(OK);
  expect(button(/^Share/).disabled).toBe(false);
});

test('Play stores a check that was known before the level was opened', async () => {
  checker.known = OK;
  const { id } = await open();
  fireEvent.click(button(/^Play/));
  await vi.waitFor(() => expect(location.pathname).toBe(`/jewels/mine/${id}`));
  expect(mine.find(id)!.check).toEqual(OK);
});

test('what is missing is said, and it can not be shared', async () => {
  checker.result = { status: 'invalid', errors: ['goal'] };
  await open();
  await screen.findByRole('button', { name: /1 thing missing/ }, { timeout: 3000 });
  expect([button(/^Play/).disabled, button(/^Share/).disabled]).toEqual([true, true]);
});
