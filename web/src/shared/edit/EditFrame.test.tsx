import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../layout';
import { setLeftHanded } from '../prefs';
import { useEditor, type Editor } from './editor';
import { EditFrame, type EditFrameProps } from './EditFrame';
import type { EditResult } from './Problems';
import type { ToolGroup } from './ToolSheet';

vi.mock('../account', async (load) => ({ ...(await load<typeof import('../account')>()), signInEnabled: () => true, signedIn: () => true }));

const SIZE = { phone: [390, 844], 'phone-side': [844, 390], tablet: [820, 1180], 'tablet-side': [1180, 820], desktop: [1440, 900] } as const;
type Name = keyof typeof SIZE;
let touch = true;
const show = (l: Name) => { touch = l !== 'desktop'; Object.assign(window, { innerWidth: SIZE[l][0], innerHeight: SIZE[l][1] }); window.dispatchEvent(new Event('resize')); };
const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse') && touch, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('test.how', '1');
  watchLayout();
  show('phone');
});
afterEach(() => { setLeftHanded(false); localStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

const OK: EditResult = { state: 'ok', text: 'Solvable in 13 moves', short: '13 moves', tier: 2, tierName: 'Medium' };
const BAD: EditResult = { state: 'bad', problems: ['The level needs a player.', 'There is no goal.'] };
const tools = (names: string) => names.split(' ').map((name) => ({ id: name, name, picture: () => <i /> }));
const GROUPS: ToolGroup[] = [{ id: 'g1', name: 'Basics', tools: tools('Wall Floor Player Crate') }, { id: 'g2', name: 'Doors', tools: tools('Door Plate Key Lock') }];

let ed: Editor<string[]>;
const press = vi.fn(), clear = vi.fn(), generate = vi.fn();
type Over = Partial<EditFrameProps> & { shared?: boolean; message?: string };
function Page(props: { over: Over }) {
  ed = useEditor<string[]>({ path: '/game', id: 'one', made: () => {}, blank: () => ['.'], store: { find: () => ({ name: 'The cold cellar', level: ['a'], shared: !!props.over.shared }), create: () => 'one', update: () => {}, copy: () => 'two', publish: async () => 'ok' } });
  const [tool, setTool] = createSignal('Wall'), [message, setMessage] = createSignal<string | null>(props.over.message ?? null);
  return (
    <EditFrame game="crates" back={{ href: '/crates', label: 'Workshop' }} editor={ed} result={OK} groups={GROUPS} tool={tool()} onTool={setTool} eraser="erase" toolsTitle="All tiles" first={['Wall', 'Floor', 'Player', 'Crate', 'Door', 'Plate']}
      play="yes" share={{ ready: true, picture: () => <i />, authorKey: 'test.author' }} onGenerate={generate} onClear={clear} clearable how={{ key: 'test.how', cards: [{ scene: () => <i />, text: 'Drag to draw.' }] }}
      {...props.over} message={message()} onMessage={() => setMessage(null)}>
      <button on:pointerdown={press}>board {tool()}</button>
    </EditFrame>
  );
}
const open = async (over: Over = {}) => {
  render(() => <Router><Route path="*" component={() => <Page over={over} />} /></Router>);
  await screen.findByRole('button', { name: /^board/ });
};
const button = (name: string | RegExp) => screen.getByRole('button', { name }), missing = (name: string | RegExp) => screen.queryByRole('button', { name });
const names = (within: Element) => [...within.querySelectorAll('.ui-tool-name')].map((x) => x.textContent);
const foot = () => names(document.querySelector('.ui-edit-foot')!);

test('every layout has all of it once, each in its order', async () => {
  await open();
  const order: Record<Name, string[]> = {
    phone: ['More', 'Erase', 'Undo', 'Redo', 'Play'], 'phone-side': ['More', 'Erase', 'Undo', 'Redo', 'Play'], tablet: ['Erase', 'Undo', 'Redo', 'Save', 'More', 'Play'],
    'tablet-side': ['Erase', 'Undo', 'Redo', 'Save', 'More', 'Play'], desktop: ['Erase', 'Undo', 'Redo', 'Save', 'Share', 'More', 'Play'],
  };
  for (const l of Object.keys(SIZE) as Name[]) {
    show(l);
    expect([l, foot()]).toEqual([l, order[l]]);
    expect(screen.getAllByRole('link', { name: 'Back: Workshop' })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['The cold cellar']);
    expect(screen.getAllByRole('button', { name: /^Save/ })).toHaveLength(1);
    expect([l, !!screen.queryByRole('complementary', { name: 'Tools' })]).toEqual([l, !l.startsWith('phone')]);
  }
});

test('Erase takes its turn and gives the tool before back', async () => {
  await open();
  fireEvent.click(button('Erase'));
  expect([button(/^board/).textContent, button('Erase').getAttribute('aria-pressed')]).toEqual(['board erase', 'true']);
  fireEvent.click(button('Erase'));
  expect([button(/^board/).textContent, button('Erase').getAttribute('aria-pressed')]).toEqual(['board Wall', 'false']);
});

test('a tool from the sheet closes it, stands first in the row and is named for a moment', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  render(() => <Router><Route path="*" component={() => <Page over={{}} />} /></Router>);
  await vi.waitFor(() => button(/^board/));
  fireEvent.click(button('All tiles'));
  const sheet = screen.getByRole('dialog', { name: 'All tiles' });
  expect(within(sheet).getAllByRole('radio')).toHaveLength(8);
  fireEvent.click(within(sheet).getByRole('radio', { name: 'Lock' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(button(/^board/).textContent).toBe('board Lock');
  expect(press).not.toHaveBeenCalled();
  expect(within(screen.getByRole('radiogroup')).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Lock', 'Wall', 'Floor', 'Player', 'Crate', 'Door']);
  const said = document.querySelector('.ui-edit-said')!;
  expect(said.textContent).toBe('Lock');
  vi.advanceTimersByTime(1600);
  expect(said.textContent).toBe('');
});

test('a choice of its own is the row, and its button says the kind', async () => {
  const pick = vi.fn();
  const groups: ToolGroup[] = [{ id: 'c', name: 'Colour', tools: tools('Red Blue'), own: { value: 'Red', onPick: pick } }, ...GROUPS];
  await open({ groups, kind: 'Kind of tile', named: true });
  expect(button('Kind of tile: Wall. All kinds')).toBeTruthy();
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Colour' })).getByRole('radio', { name: 'Blue' }));
  expect(pick).toHaveBeenCalledWith('Blue');
  expect(button(/^board/).textContent).toBe('board Wall');
  fireEvent.click(button(/^Kind of tile/));
  expect(within(screen.getByRole('dialog')).queryByRole('radiogroup', { name: 'Colour' })).toBeNull();
});

test('a name that needs its group is told in full in the row, and short in the sheet', async () => {
  const groups: ToolGroup[] = [{ id: 'l', name: 'Lines', tools: [{ id: 'Wall', name: 'Apart', full: 'Line, apart', picture: () => <i /> }, { id: 'Floor', name: 'Plain', picture: () => <i /> }] }];
  await open({ groups, first: ['Wall', 'Floor'], named: true });
  expect(within(screen.getByRole('radiogroup')).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Line, apart', 'Plain']);
  fireEvent.click(button('All tiles'));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: 'Apart' }));
  expect(document.querySelector('.ui-edit-said')!.textContent).toBe('Line, apart');
});

test('More does not darken the board', async () => {
  show('desktop');
  await open();
  fireEvent.click(button(/^More/));
  expect(document.querySelector('.ui-menu-veil')!.className).toContain('ui-menu-veil-none');
});

test('a picture follows what it reads', async () => {
  const [colour, setColour] = createSignal('red');
  await open({ groups: [{ id: 'g', name: 'Basics', tools: [{ id: 'Wall', name: 'Wall', picture: () => `/${colour()}.png` }] }] });
  const src = () => screen.getByRole('radio', { name: 'Wall' }).querySelector('img')?.getAttribute('src');
  expect(src()).toBe('/red.png');
  setColour('blue');
  expect(src()).toBe('/blue.png');
});

test('what is missing opens over the board, and the tap that closes it draws nothing', async () => {
  await open({ result: BAD, play: 'no' });
  expect((button('Play') as HTMLButtonElement).disabled).toBe(true);
  const line = button('2 things missing');
  fireEvent.click(line);
  expect(line.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getAllByRole('listitem', { hidden: true }).map((x) => x.textContent)).toEqual(['The level needs a player.', 'There is no goal.']);
  const down = () => button(/^board/).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
  press.mockClear();
  down();
  expect([screen.queryAllByRole('listitem', { hidden: true }).length, press.mock.calls.length]).toEqual([0, 0]);
  down();
  expect(press).toHaveBeenCalledTimes(1);
});

test('Escape closes the bubble, then the solution, and then leads back', async () => {
  const close = vi.fn();
  await open({ result: BAD, player: { moves: 3, at: 1, onAt: () => {}, onClose: close } });
  fireEvent.click(button('2 things missing'));
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect([screen.queryAllByRole('listitem', { hidden: true }).length, close.mock.calls.length]).toEqual([0, 0]);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
});

test.each([[false, /^More/], [true, 'Solution']] as const)('the solution takes the focus to its Play and gives it back (shared: %s)', async (shared, from) => {
  show('desktop');
  const [player, setPlayer] = createSignal<EditFrameProps['player']>(null);
  await open({ shared, solution: { ready: true, onOpen: () => {} }, get player() { return player(); } });
  button(from).focus();
  setPlayer({ moves: 3, at: 1, onAt: () => {}, onClose: () => setPlayer(null) });
  expect(document.activeElement).toBe(within(screen.getByRole('group', { name: 'Solution' })).getByRole('button', { name: 'Play' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await vi.waitFor(() => expect(document.activeElement).toBe(button(from)));
});

test('back with changes asks, by Escape as by the arrow, and only once', async () => {
  await open();
  ed.history.commit(['b']);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  await screen.findByRole('alertdialog', { name: 'Save before you leave?' });
  expect(screen.getByText('“The cold cellar” has changes that are not saved yet.')).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Back: Workshop' }));
  expect(await screen.findAllByRole('alertdialog')).toHaveLength(1);
});

test('the dot on Save says that there is something to save', async () => {
  await open();
  expect((button('Saved') as HTMLButtonElement).disabled).toBe(true);
  ed.history.commit(['b']);
  fireEvent.click(button('Save: there are changes'));
  expect(ed.unsaved()).toBe(false);
});

test('a phone types the name in a field over the keyboard, larger screens in its place', async () => {
  await open();
  fireEvent.click(button('Rename: The cold cellar'));
  const field = screen.getByRole('textbox', { name: 'Name of the level' });
  expect(document.activeElement).toBe(field);
  fireEvent.input(field, { target: { value: 'Attic' } });
  expect(screen.getByText('5 of 60')).toBeTruthy();
  fireEvent.keyDown(field, { key: 'Enter' });
  expect([ed.name(), screen.queryByRole('textbox')]).toEqual(['Attic', null]);
  show('desktop');
  const inPlace = screen.getByRole('textbox', { name: 'Name of the level' });
  fireEvent.input(inPlace, { target: { value: 'Cellar' } });
  inPlace.focus();
  fireEvent.keyDown(inPlace, { key: 'Escape' });
  expect([ed.name(), document.activeElement === inPlace, screen.queryByRole('alertdialog')]).toEqual(['Cellar', false, null]);
});

test('More has what the game can do, and the app below', async () => {
  await open({ solution: { ready: false, onOpen: () => {} } });
  fireEvent.click(button('More'));
  const more = screen.getByRole('dialog', { name: 'More' });
  const all = () => within(more).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
  expect(all().slice(1)).toEqual(['Share', 'Generate', 'Solution', 'Clear', 'How it works', 'Keep building', 'Settings', 'Achievements', 'Leaderboard']);
  fireEvent.click(within(more).getByRole('button', { name: 'Clear' }));
  expect([clear.mock.calls.length, screen.queryByRole('dialog')]).toEqual([1, null]);
  show('desktop');
  fireEvent.click(button('More'));
  expect(within(screen.getByRole('dialog', { name: 'More' })).queryByRole('menuitem', { name: 'Share' })).toBeNull(); // in the bar
  expect(document.querySelector('.ui-menu-veil')!.className).toContain('ui-menu-veil-none'); // the board stays as bright as it is
});

test('a setting of the level is in the panel at the side, else in More', async () => {
  await open({ extra: <span>Power meter</span> });
  expect(screen.queryByText('Power meter')).toBeNull();
  fireEvent.click(button('More'));
  expect(screen.getByText('Power meter')).toBeTruthy();
  fireEvent.click(button('Keep building'));
  show('tablet-side');
  expect(within(screen.getByRole('complementary')).getByText('Power meter')).toBeTruthy();
});

test('a shared level has no tools and can only be copied, shown and played', async () => {
  await open({ shared: true, solution: { ready: true, onOpen: () => {} } });
  const wide = ['Edit a copy', 'Solution', 'More', 'Play'];
  const order: Record<Name, string[]> = { phone: ['More', 'Edit a copy', 'Solution', 'Play'], 'phone-side': ['More', 'Solution', 'Edit a copy', 'Play'], tablet: wide, 'tablet-side': wide, desktop: wide };
  for (const l of Object.keys(SIZE) as Name[]) {
    show(l);
    expect([l, foot()]).toEqual([l, order[l]]);
    expect([missing(/^Save/), missing(/^Rename/), screen.queryByRole('radio'), screen.queryByRole('textbox')]).toEqual([null, null, null, null]);
  }
  expect(screen.getByText('Shared, can no longer be changed')).toBeTruthy();
});

test('a level that can not be won can be tried', async () => {
  await open({ play: 'try', result: { state: 'bad', text: 'No solution', problems: ['A crate is stuck.'] } });
  expect((button('Try it') as HTMLButtonElement).disabled).toBe(false);
  expect(button('No solution')).toBeTruthy();
});

test('How it works opens by itself the first time only', async () => {
  localStorage.clear();
  await open();
  fireEvent.click(within(screen.getByRole('dialog', { name: 'How the editor works' })).getByRole('button', { name: 'Got it' }));
  expect([screen.queryByRole('dialog'), localStorage.getItem('test.how')]).toEqual([null, '1']);
});

test('a message stands at More until it is closed', async () => {
  await open({ message: 'Draw at least 7 cells first.' });
  expect(screen.getByText('Draw at least 7 cells first.')).toBeTruthy();
  fireEvent.click(button('Close message'));
  expect(screen.queryByText('Draw at least 7 cells first.')).toBeNull();
});

test('with a mouse, a card beside the tile says its name and what it does, and goes with the pointer', async () => {
  show('desktop');
  const groups: ToolGroup[] = [{ id: 'g', name: 'Doors', tools: [{ id: 'Plate', name: 'Plate', about: 'Opens doors while something stands on it.', picture: () => <i /> }, { id: 'Door', name: 'Door', about: 'Open while a plate is held.', picture: () => <i /> }] }];
  await open({ groups });
  const tile = screen.getByRole('radio', { name: 'Plate' }), point = (type: string, pointerType: string) => tile.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType }));
  expect(tile.title).toBe(''); // no second one from the browser
  point('pointerenter', 'touch');
  expect(screen.queryByRole('tooltip')).toBeNull();
  point('pointerenter', 'mouse');
  expect((await screen.findByRole('tooltip')).textContent).toBe('Plate Opens doors while something stands on it.');
  point('pointerleave', 'mouse');
  expect(screen.queryByRole('tooltip')).toBeNull();
  fireEvent.keyDown(tile, { key: 'ArrowRight' }); // and with the arrow keys
  expect((await screen.findByRole('tooltip')).textContent).toBe('Door Open while a plate is held.');
});

test('the result is short where the name has little room', () => {
  open();
  for (const [layout, text] of [['phone', 'Solvable in 13 moves'], ['phone-side', '13 moves'], ['tablet', '13 moves'], ['desktop', 'Solvable in 13 moves']] as const) {
    show(layout);
    expect(screen.getByTitle('Solvable in 13 moves').textContent, layout).toBe(text);
  }
});
