import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import type { CheckResult } from '../state/checker';
import { mine } from '../state/mine';
import { EditorPage } from './EditorPage';
import { ShareLevel } from './ShareLevel';

// a board whose cells are 10 px wide and high; right of its 11 columns stands the wall
vi.mock('../game/renderer.js', async (load) => ({
  ...(await load<object>()),
  createRenderer: () => ({ load() {}, show() {}, destroy() {}, cellAt: (x: number, y: number) => (x >= 110 ? -1 : Math.floor(y / 10) * 11 + Math.floor(x / 10)) }),
}));
vi.mock('./tools', async (load) => ({ ...(await load<object>()), toolPictures: () => ({}) }));
vi.mock('../game/level-picture', () => ({ levelPicture: () => '' }));
const checker = vi.hoisted(() => ({ result: null as unknown, known: undefined as unknown }));
vi.mock('../state/checker', async (load) => ({ ...(await load<object>()), knownCheck: () => checker.known, check: () => Promise.resolve(checker.result) }));
vi.mock('../../shared/account', async (load) => ({ ...(await load<object>()), signInEnabled: () => true, signedIn: () => true, username: () => 'Ann' }));

const OK = { status: 'ok', par: 3, shots: 7, stars: [1, 2, 3], tier: 2, label: 'medium', solution: [], mech: [] } as unknown as CheckResult;
const ROWS = ['11223311223', '1122331122'];
const was = [innerWidth, innerHeight];
beforeEach(() => {
  checker.result = OK; checker.known = undefined;
  localStorage.setItem('games.bubbles.editorTips', '1');
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
});
afterEach(() => {
  for (const l of mine.list()) mine.remove(l.id);
  localStorage.clear();
  Object.assign(window, { innerWidth: was[0], innerHeight: was[1] });
});

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const more = (name: string) => { fireEvent.click(button(/^More/)); fireEvent.click(screen.getByRole('menuitem', { name })); };
const open = async (rows = ROWS) => {
  const { id } = mine.create('Bomb alley', rows, 7);
  window.history.replaceState(null, '', `/bubbles/editor/${id}`);
  render(() => <Router><Route path="/bubbles/editor/:id?" component={EditorPage} /></Router>);
  await screen.findByRole('img', { name: 'The board of the level' });
  return { id };
};
const fire = (type: string, x: number, y: number, o: { button?: number; buttons?: number } = {}) => {
  const e = new MouseEvent(`pointer${type}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: o.button ?? 0, buttons: o.buttons ?? 1 });
  for (const [k, v] of Object.entries({ pointerId: 1, pointerType: 'mouse' })) Object.defineProperty(e, k, { value: v });
  document.querySelector('.bubbles-edit')!.dispatchEvent(e);
};
const line = (y: number, from: number, to: number, o = {}) => { fire('down', from * 10 + 5, y * 10 + 5, o); for (let c = from + 1; c <= to; c++) fire('move', c * 10 + 5, y * 10 + 5, o); fire('up', to * 10 + 5, y * 10 + 5, { ...o, buttons: 0 }); };

test('a line of bubbles is one step for Undo', async () => {
  const l = await open();
  pick('Green');
  line(2, 0, 2);
  fireEvent.click(button(/^Save/));
  expect(mine.find(l.id)!.rows).toEqual([...ROWS, '444........']);
  fireEvent.click(button(/^Undo/));
  fireEvent.click(button(/^Save/));
  expect(mine.find(l.id)!.rows).toEqual(ROWS);
});

test('the right button erases, and a press on the wall draws nothing', async () => {
  await open();
  line(1, 0, 1, { button: 2, buttons: 2 });
  fireEvent.click(button(/^Save/));
  expect(mine.list()[0].rows).toEqual([ROWS[0], '..22331122']);
  fire('down', 115, 5); fire('up', 115, 5, { buttons: 0 });
  expect(button(/^Save/).disabled).toBe(true);
});

test('a colour picked while a stone or the eraser is in use brings the coloured bubble back', async () => {
  await open();
  const chosen = () => screen.getAllByRole('radio', { checked: true }).map((r) => r.getAttribute('aria-label') ?? r.textContent);
  pick('Ice'); pick('Stone'); pick('Blue');
  expect(chosen()).toEqual(['Blue', 'Ice']);
  fireEvent.click(button('Erase'));
  pick('Red');
  expect(chosen()).toEqual(['Red', 'Ice']);
});

test('Clear, Shuffle shots and the power meter are steps for Undo, and nothing asks', async () => {
  const { id } = await open();
  more('Clear');
  expect(screen.queryByRole('alertdialog')).toBeNull();
  more('Shuffle shots');
  fireEvent.click(screen.getByRole('switch', { name: 'Power meter' }));
  fireEvent.click(button(/^Save/));
  const changed = mine.find(id)!;
  expect([changed.rows, changed.powers, changed.seed === 7]).toEqual([['...........'], true, false]);
  for (let i = 0; i < 3; i++) fireEvent.click(button(/^Undo/));
  fireEvent.click(button(/^Save/));
  const back = mine.find(id)!;
  expect([back.rows, !!back.powers, back.seed]).toEqual([ROWS, false, 7]);
});

test('a level that can be cleared can be played, and its check is kept with it', async () => {
  const { id } = await open();
  expect(button(/^Play/).disabled).toBe(true);
  await vi.waitFor(() => expect(button(/^Play/).disabled).toBe(false), 3000);
  expect(mine.find(id)!.check).toMatchObject({ status: 'ok', par: 3 });
});

test('Play stores a check that was known before the level was opened', async () => {
  checker.known = OK;
  const { id } = await open();
  expect(mine.find(id)!.check).toBeUndefined();
  fireEvent.click(button(/^Play/));
  await vi.waitFor(() => expect(location.pathname).toBe(`/bubbles/mine/${id}`));
  expect(mine.find(id)!.check).toMatchObject({ status: 'ok', par: 3 });
});

test('a fast drag leaves no gaps, erasing neither', async () => {
  await open();
  pick('Green');
  fire('down', 5, 25); fire('move', 95, 25); fire('up', 95, 25, { buttons: 0 });
  const right = { button: 2, buttons: 2 };
  fire('down', 5, 5, right); fire('move', 105, 5, right); fire('up', 105, 5, { ...right, buttons: 0 });
  fireEvent.click(button(/^Save/));
  expect(mine.list()[0].rows).toEqual(['...........', ROWS[1], '4444444444.']);
});

test('what is missing is said, and it can not be shared', async () => {
  checker.result = { status: 'invalid', errors: ['floating'] };
  await open();
  await screen.findByRole('button', { name: /1 thing missing/ }, { timeout: 3000 });
  expect([button(/^Play/).disabled, button(/^Share/).disabled]).toEqual([true, true]);
});

test('from the Workshop a level is shared under the name typed there', async () => {
  const l = mine.create('Bomb alley', ROWS, 7), publish = vi.spyOn(mine, 'publish').mockResolvedValue('ok'), close = vi.fn();
  render(() => <Router><Route path="*" component={() => <ShareLevel level={l} onClose={close} />} /></Router>);
  const dialog = await screen.findByRole('dialog');
  fireEvent.input(within(dialog).getByRole('textbox', { name: 'Name of the level' }), { target: { value: 'Attic' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Share for good' }));
  expect([mine.find(l.id)!.name, publish.mock.calls]).toEqual(['Attic', [[l.id, 'Ann']]]);
  await vi.waitFor(() => expect(close).toHaveBeenCalled());
  publish.mockRestore();
});
