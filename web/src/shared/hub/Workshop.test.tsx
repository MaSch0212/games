import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../layout';
import { QuestionHost } from '../ui/Question';
import type { HubGame } from './game';
import { HubPage } from './Hub';
import { workshopViews, type OtherLevel, type OwnLevel, type WorkshopGame } from './Workshop';

vi.mock('../account', async (orig) => ({ ...(await orig<object>()), signInEnabled: () => true }));

type Other = OtherLevel & { tier: number };
const was = [innerWidth, innerHeight];
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
const OK = { status: 'ok' };
const draft = (id: string, name: string, check?: { status: string }): OwnLevel => ({ id, name, updatedAt: Date.now(), check });
const sharedOne = (id: string, name: string): OwnLevel => ({ id, name, updatedAt: 1, publishedAt: '2020-12-12T12:00:00Z', check: OK });
const OTHERS: Other[] = [{ id: 'o1', name: 'Corner trouble', author: 'Lena', tier: 3 }, { id: 'o2', name: 'Two ways out', author: '', tier: 1 }, { id: 'o3', name: 'Nine boxes', author: 'Jonas', tier: 5 }];

type Shop = WorkshopGame<OwnLevel, Other>;
function shop(own: OwnLevel[], others: Other[] = [], more: Partial<Shop> = {}) {
  const [mine, setMine] = createSignal(own);
  const s: Shop = {
    intro: 'Build your own rooms.', first: 'Place walls.', mine, owns: (id) => own.some((l) => l.id === id), remove: vi.fn((l) => setMine((all) => all.filter((x) => x !== l))),
    copy: vi.fn(() => 'the-copy'), check: vi.fn(), problem: () => 'No solution', share: (l, close) => <div role="dialog" aria-label={`share ${l.name}`}><button onClick={close}>close it</button></div>,
    shared: () => others, sharedState: () => 'ok', refresh: vi.fn(),
    level: (l) => ('tier' in l ? { id: l.id, tier: l.tier } : l.check?.status === 'ok' ? { id: l.id, tier: 2 } : null), measure: () => '44 moves', picture: () => '', ...more,
  };
  return s;
}
/** Solved: only level o3, with 2 stars. */
const game = (s: Shop): HubGame => ({
  id: 'crates', title: 'Crates', path: '/crates', badges: { first: 'Flawless', second: 'Optimal', notFirst: 'Not Flawless yet', whyFirst: '', notSecond: 'Not Optimal yet', whySecond: '', goSecond: 'Go for Optimal' },
  done: (l) => l.id === 'o3', result: (l) => (l.id === 'o3' ? { stars: 2 } : null), tier: (l) => ({ tier: l.tier, name: ['Easy', 'Medium', 'Hard', 'Expert', 'Master'][l.tier - 1] }), picture: () => '', missing: () => true,
  levels: () => ({ list: () => [], state: () => 'ok', retry: () => {}, playable: () => true, next: () => 0 }), today: () => null, refresh: () => {},
  challenges: [{ id: 'daily', name: 'Daily', make: () => ({ main: () => null }) }], endless: [{ id: 'endless', name: 'Endless', make: () => ({ main: () => null }) }],
  workshop: workshopViews(s), help: () => null,
});
const show = async (g: HubGame, hash: string) => {
  window.history.replaceState(null, '', `/crates${hash}`);
  render(() => <><Router><Route path="/crates" component={() => <HubPage game={g} />} /><Route path="*" component={() => <p>elsewhere</p>} /></Router><QuestionHost /></>);
  await screen.findByRole('heading', { level: 1 });
};
const cards = () => [...document.querySelectorAll('.ui-shelf-card strong')].map((e) => e.textContent);
const openMenu = async (name: string) => { fireEvent.click(screen.getByRole('button', { name: `${name}: more` })); return screen.findByRole('menu'); };
const entries = (menu: HTMLElement) => within(menu).getAllByRole('menuitem').map((e) => e.textContent!.trim());

beforeEach(() => { watchLayout(); size(390, 844); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); vi.spyOn(window, 'scrollBy').mockImplementation(() => {}); });
afterEach(() => size(was[0], was[1]));

test('the tab opens on My levels, without any on Other players; #workshop always shows My levels', async () => {
  await show(game(shop([draft('a', 'My cellar', OK)], OTHERS)), '');
  fireEvent.click(screen.getByRole('tab', { name: /Workshop/ }));
  await waitFor(() => expect(window.location.hash).toBe('#workshop'));
  cleanup();
  await show(game(shop([], OTHERS)), '');
  fireEvent.click(screen.getByRole('tab', { name: /Workshop/ }));
  await waitFor(() => expect(window.location.hash).toBe('#others'));
  cleanup();
  await show(game(shop([], OTHERS)), '#workshop');
  expect(screen.getByText('Build your first level')).toBeTruthy();
  expect(screen.getAllByRole('link', { name: 'New level' })).toHaveLength(1);
});

test('drafts and shared levels stand apart, and a group without levels is left out', async () => {
  await show(game(shop([draft('a', 'My cellar', OK), sharedOne('b', 'First try')])), '#workshop');
  const names = (group: string) => [...screen.getByRole('region', { name: group }).querySelectorAll('strong')].map((e) => e.textContent);
  expect([names('Drafts'), names('Shared')]).toEqual([['My cellar'], ['First try']]);
  expect(screen.getByText('Can be shared · 44 moves')).toBeTruthy();
  expect(screen.getByText('12 December 2020 · 44 moves')).toBeTruthy();
  cleanup();
  await show(game(shop([sharedOne('b', 'First try')])), '#workshop');
  expect(screen.queryByRole('region', { name: 'Drafts' })).toBeNull();
});

test('a draft without a check is checked; until it can be played its card says why not', async () => {
  const s = shop([draft('a', 'Attic'), draft('b', 'Dead end', { status: 'unsolvable' }), sharedOne('c', 'First try')]);
  await show(game(s), '#workshop');
  expect(vi.mocked(s.check).mock.calls.map(([l]) => l.id)).toEqual(['a']);
  expect(screen.getByText('Not checked')).toBeTruthy();
  expect(screen.getByText('No solution')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Play Attic' }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('link', { name: 'Play First try' }).getAttribute('href')).toBe('/crates/mine/c');
});

test('the menu of a draft: Edit, Share once it is checked, Delete', async () => {
  await show(game(shop([draft('a', 'My cellar', OK), draft('b', 'Attic')])), '#workshop');
  let menu = await openMenu('Attic');
  expect(entries(menu)).toEqual(['Edit', 'Share', 'Delete']);
  expect((within(menu).getByRole('menuitem', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
  expect(within(menu).getByText(/once the level is checked/)).toBeTruthy();
  fireEvent.keyDown(menu, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  menu = await openMenu('My cellar');
  expect(within(menu).getByRole('menuitem', { name: 'Edit' }).getAttribute('href')).toBe('/crates/editor/a');
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Share' }));
  await screen.findByRole('dialog', { name: 'share My cellar' });
  fireEvent.click(screen.getByText('close it'));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'share My cellar' })).toBeNull());
});

test('the menu of a shared level: View, Edit a copy, Copy link, which says that it is copied', async () => {
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  const s = shop([sharedOne('b', 'First try')]);
  await show(game(s), '#workshop');
  let menu = await openMenu('First try');
  expect(entries(menu)).toEqual(['View', 'Edit a copy', 'Copy link']);
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Copy link' }));
  await screen.findByText('Link copied');
  expect(writeText).toHaveBeenCalledWith(`${location.origin}/crates/shared/b`);
  menu = await openMenu('First try');
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Edit a copy' }));
  await waitFor(() => expect(location.pathname).toBe('/crates/editor/the-copy'));
  expect(vi.mocked(s.copy).mock.calls[0][1]).toBe('First try (copy)');
});

test('Delete asks first', async () => {
  const s = shop([draft('a', 'My cellar', OK), draft('b', 'Attic')]);
  await show(game(s), '#workshop');
  fireEvent.click(within(await openMenu('My cellar')).getByRole('menuitem', { name: 'Delete' }));
  let question = await screen.findByRole('alertdialog', { name: 'Delete “My cellar”?' });
  fireEvent.click(within(question).getByRole('button', { name: 'Keep it' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(s.remove).not.toHaveBeenCalled();
  fireEvent.click(within(await openMenu('My cellar')).getByRole('menuitem', { name: 'Delete' }));
  question = await screen.findByRole('alertdialog');
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(cards()).toEqual(['Attic']));
});

test('others’ levels: the whole card leads there, own ones are left out, and the search finds level and player', async () => {
  const s = shop([draft('o2', 'Two ways out', OK)], OTHERS);
  await show(game(s), '#others');
  expect(s.refresh).toHaveBeenCalled();
  expect(cards()).toEqual(['Corner trouble', 'Nine boxes']);
  expect(screen.getByRole('link', { name: 'Play Corner trouble, by Lena, Hard' }).getAttribute('href')).toBe('/crates/shared/o1');
  fireEvent.input(screen.getByLabelText('Search by level or player'), { target: { value: 'jonas' } });
  await waitFor(() => expect(cards()).toEqual(['Nine boxes']));
  expect(screen.getByText('1 level')).toBeTruthy();
});

test('the filter tells how many levels are left, then what it asks for, and is still there after a level', async () => {
  const g = game(shop([], OTHERS));
  await show(g, '#others');
  fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
  const dialog = await screen.findByRole('dialog', { name: 'Filter' });
  expect(within(dialog).getByRole('button', { name: 'Show 3 levels' })).toBeTruthy();
  fireEvent.input(within(dialog).getByLabelText('Easiest difficulty'), { target: { value: '2' } });
  await within(dialog).findByRole('button', { name: 'Show 2 levels' });
  fireEvent.click(within(dialog).getByRole('radio', { name: 'Not solved yet' }));
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Show 1 level' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText('Hard to Master · Not solved yet')).toBeTruthy();
  cleanup();
  await show(g, '#others');
  expect(cards()).toEqual(['Corner trouble']);
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(cards()).toHaveLength(3));
});

test('where there is room the filter stands open and works at once', async () => {
  size(1280, 800);
  await show(game(shop([], OTHERS)), '#others');
  expect(screen.queryByRole('button', { name: 'Filter' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'Hardest' }));
  await waitFor(() => expect(cards()).toEqual(['Nine boxes', 'Corner trouble', 'Two ways out']));
});

test('no level fits: the search and the filter are cleared together', async () => {
  await show(game(shop([], OTHERS)), '#others');
  fireEvent.input(screen.getByLabelText('Search by level or player'), { target: { value: 'nothing like it' } });
  await screen.findByText('No level fits');
  expect(document.querySelector('.ui-ws-row')).toBeNull(); // no "0 levels" above it
  fireEvent.click(screen.getByRole('button', { name: 'Clear the filter' }));
  await waitFor(() => expect(cards()).toHaveLength(3));
});

test('nobody shared a level; nothing could be loaded; only the last list is there', async () => {
  await show(game(shop([], [])), '#others');
  expect(screen.getByText('Nobody has shared a level yet')).toBeTruthy();
  expect(screen.queryByLabelText('Search by level or player')).toBeNull();
  cleanup();
  const s = shop([], [], { sharedState: () => 'offline' });
  await show(game(s), '#others');
  expect(screen.getByRole('alert').textContent).toContain('No connection');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(s.refresh).toHaveBeenCalledTimes(2);
  cleanup();
  await show(game(shop([], OTHERS, { sharedState: () => 'offline' })), '#others');
  expect(screen.getByText('The list from your last visit.')).toBeTruthy();
  expect(cards()).toHaveLength(3);
});
