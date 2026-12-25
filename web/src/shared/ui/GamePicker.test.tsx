import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { watchLayout } from '../layout';
import { myGames } from '../my-games';
import { GamePicker, type PickGame } from './GamePicker';

const was = [innerWidth, innerHeight];
const show = (width: number, height: number) => { Object.assign(window, { innerWidth: width, innerHeight: height }); window.dispatchEvent(new Event('resize')); };
const EMPTY = { favorites: [], hidden: [], at: 0, owner: '' };
const mine = (part: { favorites?: string[]; hidden?: string[] }) => myGames.absorb(myGames.lists(), { ...EMPTY, ...part });
beforeEach(() => { watchLayout(); show(1440, 900); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { mine({}); show(was[0], was[1]); });

const ALL: PickGame = { id: 'overall', name: 'Overall', icon: 'podium' };
const NAMES = ['Crates', 'Bubbles', 'Hive', 'Jewels', 'Escape'];
const games = (n: number): PickGame[] => Array.from({ length: n }, (_, i) => { const name = NAMES[i] ?? `Game ${i + 1}`; return { id: name.toLowerCase().replace(' ', '-'), name, icon: 'gem' }; });

const change = vi.fn();
function open(n: number, value = 'overall') {
  render(() => <GamePicker label="Choose a game" all={ALL} games={games(n)} value={value} onChange={change} />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  return { button, dialog: screen.getByRole('dialog', { name: 'Choose a game' }) };
}
/** What can be chosen, in the order it stands there. */
const entries = () => [...screen.getByRole('dialog').querySelectorAll('.ui-pick')].map((e) => e.querySelector('.ui-fit')!.textContent);
const search = () => within(screen.getByRole('dialog')).queryByRole('searchbox', { name: 'Find a game' });
beforeEach(() => change.mockReset());

test.each([['a panel', 1440, 900, '.ui-menu'], ['a drawer', 390, 844, '.ui-drawer']])('it opens %s; choosing tells it, closes it and gives the button the focus back', (_, width, height, kind) => {
  show(width, height);
  const { button, dialog } = open(5);
  expect(button.textContent).toBe('Overall');
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(dialog.matches(kind)).toBe(true);
  expect(dialog.contains(document.activeElement)).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Hive' }));
  expect(change.mock.calls).toEqual([['hive']]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
});

test('choosing the one that is open only closes it', () => {
  open(5, 'hive');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hive' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(change).not.toHaveBeenCalled();
});

test('eight games are seen at a glance: no search', () => {
  open(8);
  expect(search()).toBeNull();
});

test('from nine games on there is a search', () => {
  open(9);
  expect(document.activeElement).toBe(search());
  fireEvent.input(search()!, { target: { value: 'hi' } });
  expect(entries()).toEqual(['Overall', 'Hive']); // the way back to everything stays
  fireEvent.keyDown(search()!, { key: 'ArrowDown' });
  expect(document.activeElement?.querySelector('.ui-fit')?.textContent).toBe('Hive');
  fireEvent.input(search()!, { target: { value: 'nothing like it' } });
  expect(entries()).toEqual(['Overall']);
  expect(screen.getByRole('status').textContent).toBe('No game with this name');
  fireEvent.input(search()!, { target: { value: '' } });
  expect(entries()).toHaveLength(10);
});

test.each([[8, '380px'], [9, '720px']])('the panel for %i games is %s wide', (n, width) => {
  expect(open(n).dialog.style.width).toBe(width);
});

test('on a phone the search has no focus, so no keyboard covers the list', () => {
  show(390, 844);
  open(9);
  expect(search()).toBeTruthy();
  expect(document.activeElement?.getAttribute('aria-current')).toBe('true');
});

test('on a phone on its side the drawer has a cross in place of its grip', () => {
  show(844, 390);
  open(9);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('favorites come first, under a heading; hidden games last', () => {
  mine({ favorites: ['hive'], hidden: ['crates'] });
  open(5);
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Favorites', 'More games']);
  expect(entries()).toEqual(['Overall', 'Hive', 'Bubbles', 'Jewels', 'Escape', 'Crates']);
});

test('without favorites there is one group without a heading, and a hidden game is still the last one', () => {
  mine({ hidden: ['bubbles'] });
  open(5);
  expect(screen.queryByRole('heading')).toBeNull();
  expect(entries()).toEqual(['Overall', 'Crates', 'Hive', 'Jewels', 'Escape', 'Bubbles']);
});

test('the keyboard: the open entry has the focus, the arrows go through all of them across the groups, Escape closes', () => {
  mine({ favorites: ['hive'] });
  const { button } = open(5, 'hive');
  const at = () => document.activeElement?.querySelector('.ui-fit')?.textContent;
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
  expect([...document.querySelectorAll('[aria-current="true"]')]).toEqual([document.activeElement]);
  expect(at()).toBe('Hive');
  press('ArrowDown');
  expect(at()).toBe('Crates');
  press('ArrowUp'); press('ArrowUp');
  expect(at()).toBe('Overall');
  press('End');
  expect(at()).toBe('Escape');
  press('Escape');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
});

test('from the search the arrow down leads into the list, the other keys stay in the field', () => {
  open(9);
  const left = fireEvent.keyDown(search()!, { key: 'ArrowLeft' });
  expect([left, document.activeElement]).toEqual([true, search()]); // true: nobody took the key
  fireEvent.keyDown(search()!, { key: 'ArrowDown' });
  expect(document.activeElement?.querySelector('.ui-fit')?.textContent).toBe('Overall');
});

test('24 games: all are there, none is drawn twice', () => {
  mine({ favorites: ['hive', 'game-20'], hidden: ['crates'] });
  open(24);
  expect(entries()).toHaveLength(25);
  expect(new Set(entries())).toEqual(new Set(['Overall', ...games(24).map((g) => g.name)]));
});

test('a game that does not exist: the entry for everything is open', () => {
  const { button } = open(5, 'nonsense');
  expect(button.textContent).toBe('Overall');
  expect(document.querySelector('[aria-current="true"]')?.textContent).toBe('Overall');
});

test('a value stands beside the name and is said in words', () => {
  const one: PickGame = { ...games(1)[0], value: '#4', says: 'place 4' };
  render(() => <GamePicker label="Choose a game" all={ALL} games={[one]} value="overall" onChange={change} />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button', { name: 'Crates, place 4' }).textContent).toBe('Crates#4');
});

test('something else can open it too', () => {
  const [on, setOn] = createSignal(false);
  render(() => <GamePicker label="Choose a game" all={ALL} games={games(5)} value="overall" onChange={change} open={on()} onOpen={setOn} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  setOn(true);
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(on()).toBe(false);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button'));
});

describe('while it is open', () => {
  /** A page that hands over new objects each time, as the leaderboard does. */
  function changing(first: number, value = 'overall') {
    const [n, setN] = createSignal(first), [values, setValues] = createSignal(false);
    const list = () => games(n()).map((g) => ({ ...g, value: values() ? '#4' : undefined }));
    render(() => <GamePicker label="Choose a game" all={{ ...ALL, value: values() ? '#1' : undefined }} games={list()} value={value} onChange={change} />);
    fireEvent.click(screen.getByRole('button'));
    return { setN, setValues };
  }
  const named = (name: string) => [...screen.getByRole('dialog').querySelectorAll<HTMLElement>('.ui-pick')].find((e) => e.querySelector('.ui-fit')!.textContent === name)!;

  test('the open game far down in the list is in sight from the start', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('.ui-pick[aria-current]') ? 700 : 0; });
    open(24, 'game-20');
    await vi.waitFor(() => expect(document.querySelector('.ui-picker-list')!.scrollTop).toBe(700));
  });

  test('new values change the entries in place: the one with the focus keeps it', () => {
    const { setValues } = changing(24, 'hive');
    const hive = named('Hive');
    hive.focus();
    setValues(true);
    expect(hive.textContent).toBe('Hive#4');
    expect(named('Hive')).toBe(hive);
    expect(document.activeElement).toBe(hive);
  });

  test.each([['a panel', 1440, 900], ['a drawer', 390, 844]])('games that come late: %s gets its search and its size, the focus stays', (_, width, height) => {
    show(width, height);
    const { setN } = changing(0);
    const all = named('Overall'), dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(all);
    setN(24);
    expect(entries()).toHaveLength(25);
    expect(search()).toBeTruthy();
    expect(document.activeElement).toBe(all);
    if (width === 1440) expect(dialog.style.width).toBe('720px');
  });

  test('turned to its side, an upright tablet gets a panel as high as the room below the button’s new place, with what was typed', async () => {
    show(820, 1180);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = !this.matches('.ui-picker-button') ? 0 : document.documentElement.dataset.layout === 'tablet' ? 1100 : 22; // at the foot, then in the bar
      return new DOMRect(400, top, 130, 48);
    });
    open(24);
    fireEvent.input(search()!, { target: { value: 'hi' } });
    show(1180, 820);
    expect(screen.getByRole('dialog').matches('.ui-menu')).toBe(true);
    await vi.waitFor(() => expect(document.querySelector<HTMLElement>('.ui-picker-room')!.style.maxHeight).toBe('694px'));
    expect((search() as HTMLInputElement).value).toBe('hi');
    expect(entries()).toEqual(['Overall', 'Hive']);
  });

  test('opened again, the search is empty', () => {
    const { button } = open(9);
    fireEvent.input(search()!, { target: { value: 'hi' } });
    fireEvent.click(button);
    fireEvent.click(button);
    expect((search() as HTMLInputElement).value).toBe('');
  });

  test('the list keeps its height while it is searched, until the window changes', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(500);
    show(390, 844);
    open(9);
    const list = document.querySelector<HTMLElement>('.ui-picker-list')!;
    fireEvent.input(search()!, { target: { value: 'hi' } });
    expect(list.style.height).toBe('500px');
    show(390, 700);
    expect(list.style.height).toBe('');
  });

  test('the place that says nothing was found is there before, empty', () => {
    open(9);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    fireEvent.input(search()!, { target: { value: 'zz' } });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('No game with this name');
  });
});

test('with touch the wide panel does not go into the search either, and has no cross', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)', addEventListener: () => {}, removeEventListener: () => {} }));
  open(9);
  expect(search()).toBeTruthy();
  expect(document.activeElement?.getAttribute('aria-current')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  vi.unstubAllGlobals();
});

test('the wide panel begins where its button does, over a level as far left as the dialog needs; the small one ends where it does', async () => {
  const at = (n: number, frame?: DOMRect) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return parseFloat(this.style.width) || 0; });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { return frame && this.matches('.ui-page-over') ? frame : new DOMRect(600, 22, 130, 48); });
    const { unmount } = render(() => <div class={frame ? 'ui-page-over' : ''}><GamePicker label="Choose a game" all={ALL} games={games(n)} value="overall" onChange={change} /></div>);
    fireEvent.click(screen.getByRole('button'));
    const { left, width } = screen.getByRole('dialog').style;
    unmount();
    return [left, width];
  };
  expect(at(9)).toEqual(['600px', '720px']);
  expect(at(8)).toEqual(['350px', '380px']);
  expect(at(9, new DOMRect(270, 100, 900, 700))).toEqual(['438px', '720px']);
});
