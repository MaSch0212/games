import { cleanup, fireEvent, render, screen, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { createRoot } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HubPage } from '../../crates/hub/HubPage';
import { refreshDaily } from '../../crates/state/daily';
import { save } from '../../crates/state/save';
import * as account from '../account';
import { watchHoliday } from '../holiday';
import { watchLayout } from '../layout';
import { usePageClass } from '../page';
import type { Player } from './Players';

const level = (date: string) => ({ id: `daily-${date}`, date, theme: 'ice', rows: ['#####', '#@$.#', '#####'], par: 10, score: 40, tier: 3, label: 'Hard', mech: [] });
const campaign = [{ id: 'a', rows: ['#'], par: 3, score: 1, tier: 1, label: 'Easy', mech: [] }];
// Thursday the 17th has begun at UTC+14, so the server already serves it; here it is still Wednesday.
// And the first week of the server: two weeks ago, then a week the server was off
const DAILIES = ['2026-12-17', '2026-12-16', '2026-12-15', '2026-12-14', '2026-12-06', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01', '2026-11-30'];

const player = (rank: number, username: string, more: Partial<Player> = {}): Player => ({ rank, username, stars: 3, moves: 50 + rank, days: 2, onTime: true, ...more });
const waits = (username: string, days: number, more: Partial<Player> = {}): Player => ({ rank: 0, username, stars: 0, days, waiting: true, ...more });
const answer = (entries: Player[], more: object = {}) => ({ date: '2026-12-16', solved: entries.filter((e) => !e.waiting).length, count: entries.length, entries, me: entries.find((e) => e.me) ?? null, ...more });

let dailies: string[] | null, players: object | null, username: string | null, asked: string[], headers: Record<string, string>;
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
watchLayout();
watchHoliday();

beforeEach(() => {
  size(1100, 800);
  dailies = DAILIES; players = answer([]); username = null; asked = []; headers = {};
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 20, 0));
  document.dispatchEvent(new Event('visibilitychange'));
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = String(input); asked.push(url);
    if (url.endsWith('/players')) { if (!players) throw new TypeError('offline'); return Response.json(players); }
    if (url === '/api/daily') { if (!dailies) throw new TypeError('offline'); return Response.json({ levels: dailies.map(level) }, { headers }); }
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return username ? Response.json({ identities: [{ provider: 'google', name: 'M', email: 'm@example.com' }], username }) : new Response('{}', { status: 401 });
    return Response.json({ version: 'v', campaign });
  }));
});
afterEach(() => vi.useRealTimers());

const days = () => [...document.querySelectorAll<HTMLElement>('.crate-week .ui-day')];
const hrefs = () => days().map((d) => d.getAttribute('href'));
async function open(from: 'game' | null = null) {
  if (from) createRoot(() => usePageClass(from)); // the page shown before the overview
  window.history.replaceState(null, '', '/crates#daily');
  render(() => (<Router><Route path="/crates" component={HubPage} /><Route path="*" component={() => <p>a level</p>} /></Router>));
}
const week = () => vi.waitFor(() => expect(days().length).toBe(7));
const rows = () => [...document.querySelectorAll('.ui-players-room .ui-players-row')].map((r) => r.querySelector('.ui-players-name')?.textContent);
const own = () => document.querySelector('.ui-players-me');

// one save for the whole file: these run in order and add to it
test('nothing solved yet: the list of the others, and the own row at the bottom that asks to begin', async () => {
  players = answer([player(1, 'Ann'), player(2, 'Bo', { days: 0 }), waits('Cy', 5)]);
  await account.refreshAccount();
  await open();
  await week();
  await vi.waitFor(() => expect(rows()).toEqual(['Ann', 'Bo', 'Cy']));
  expect(document.querySelector('.ui-players-row')!.textContent).toContain('51 moves');
  expect(document.querySelectorAll('.ui-players-row')[2].textContent).toContain('Not solved yet');
  expect(own()!.textContent).toContain('Solve today’s to start a streak');
  expect(screen.queryByRole('button', { name: /show all/ })).toBeNull(); // they are all here
  expect(screen.getByRole('link', { name: /^Today · Wednesday: 16 December, Hard/ }).getAttribute('href')).toBe('/crates/daily/2026-12-16');
});

test('the week: played days are links, days to come are locked, each says how it was solved', async () => {
  save.absorb({ best: { 'daily-2026-12-14': 30, 'daily-2026-12-15': 10 }, onTime: { 'daily-2026-12-15': true } });
  await open();
  await week();
  expect(hrefs()).toEqual(['/crates/daily/2026-12-14', '/crates/daily/2026-12-15', '/crates/daily/2026-12-16', null, null, null, null]);
  expect(days().map((d) => d.dataset.state)).toEqual(['solved', 'solved', 'open', 'locked', 'locked', 'locked', 'locked']);
  const said = days().map((d) => d.getAttribute('aria-label'));
  expect(said[0]).toMatch(/^Monday 14 December: Hard, .*Solved later$/);
  expect(said[1]).toMatch(/Solved on the day$/);
  expect(said[2]).toBe('Wednesday 16 December: Hard, Not solved yet');
  expect(said[3]).toBe('Thursday 17 December: Not open yet'); // served already, but not yet here; its difficulty is not given away
  expect(days().map((d) => d.hasAttribute('data-today'))).toEqual([false, false, true, false, false, false, false]);
  expect(own()!.textContent).toMatch(/Solve today’s to make it 2/);
});

test('earlier weeks are picked with the arrows or from the list; the pick is kept only for coming back from a level', async () => {
  await open();
  await week();
  expect((screen.getByRole('button', { name: 'Week after' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(document.querySelector('.ui-weeks-now')!);
  // only weeks with levels: this one and the first, not the week without any
  const items = screen.getAllByRole('menuitemradio');
  expect(items.map((x) => x.textContent!.match(/\d of 7/)![0])).toEqual(['2 of 7', '0 of 7']);
  expect(items.map((x) => x.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  fireEvent.click(items[1]);
  expect(hrefs()[0]).toBe('/crates/daily/2026-11-30');
  expect(hrefs().every(Boolean)).toBe(true); // every day of that week can still be played
  expect((screen.getByRole('button', { name: 'Week before' }) as HTMLButtonElement).disabled).toBe(true);
  // a day opened, then back from its level: the same week
  fireEvent.click(days()[0]);
  await vi.waitFor(() => expect(location.pathname).toBe('/crates/daily/2026-11-30'));
  cleanup();
  await open('game');
  await week();
  expect(hrefs()[0]).toBe('/crates/daily/2026-11-30');
  // another tab and back: this week again
  fireEvent.click(screen.getByRole('tab', { name: 'Levels' }));
  await vi.waitFor(() => expect(days().length).toBe(0));
  fireEvent.click(screen.getByRole('tab', { name: /Challenges/ }));
  await vi.waitFor(() => expect(hrefs()[0]).toBe('/crates/daily/2026-12-14'));
});

test('without an account server there is no list, only the own row', async () => {
  await open();
  await week();
  expect(own()).toBeTruthy();
  expect(document.querySelector('.ui-players-room')).toBeNull();
});

test('more players than fit: a dialog with all of them, and the own place with them', async () => {
  username = 'Me';
  await account.refreshAccount();
  const many = Array.from({ length: 9 }, (_, i) => player(i + 1, `P${i + 1}`));
  players = answer([...many, waits('Me', 1, { me: true })]);
  await open();
  const all = await screen.findByRole('button', { name: 'Today’s players: show all 10' });
  expect(rows()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5']);
  expect(own()).toBeTruthy(); // waiting: not in the list but at the bottom
  fireEvent.click(all);
  const dialog = await screen.findByRole('dialog', { name: 'Today’s players' });
  expect(within(dialog).getAllByRole('listitem').length).toBe(10);
  expect(within(dialog).getByText('You')).toBeTruthy();
});

test('today has passed midnight while the page was open: the next day is today, and both lists are asked for again', async () => {
  await account.refreshAccount();
  await open();
  await week();
  await vi.waitFor(() => expect(asked).toContain('/api/daily/2026-12-16/players'));
  await refreshDaily(); // the one asked for on opening is through
  vi.setSystemTime(new Date(2026, 11, 17, 0, 0, 5));
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.waitFor(() => expect(days().findIndex((d) => d.hasAttribute('data-today'))).toBe(3));
  expect(days()[3].dataset.state).toBe('open');
  await vi.waitFor(() => expect(asked).toContain('/api/daily/2026-12-17/players'));
  expect(asked.filter((u) => u === '/api/daily').length).toBeGreaterThan(1);
});

test('a device clock a day behind: the server’s time says what today is', async () => {
  vi.setSystemTime(new Date(2026, 11, 15, 12));
  headers = { Date: new Date(2026, 11, 16, 12).toUTCString() };
  await open();
  await vi.waitFor(() => expect(days().findIndex((d) => d.hasAttribute('data-today'))).toBe(2));
  headers = { Date: new Date(2026, 11, 15, 12).toUTCString() }; // and right again for the tests to come
  await refreshDaily(); // (may still be the last one, with the old time)
  await refreshDaily();
});

test('today’s level is not made yet: Pim says so, and the days before are there', async () => {
  dailies = DAILIES.slice(2);
  await open();
  expect(await screen.findByText('Today’s level is still being made')).toBeTruthy();
  await week();
  expect(days()[2].dataset.state).toBe('none');
  expect(days()[2].getAttribute('aria-label')).toMatch(/Still being made$/);
  expect(document.querySelector('.ui-players')).toBeNull();
  dailies = DAILIES;
  fireEvent.click(screen.getByRole('button', { name: 'Look again' }));
  await vi.waitFor(() => expect(days()[2].dataset.state).toBe('open'));
});

test('no connection: the last list stays playable; a phone shows the own row alone, larger screens say who is missing', async () => {
  await account.refreshAccount();
  await refreshDaily();
  dailies = null; players = null;
  await open();
  await week();
  expect(await screen.findByText('The list from your last visit.')).toBeTruthy();
  expect(await screen.findByText('The other players are missing')).toBeTruthy();
  expect(own()).toBeTruthy();
  size(390, 844);
  await vi.waitFor(() => expect(screen.queryByText('The other players are missing')).toBeNull());
  expect(own()).toBeTruthy();
});

test('today’s just solved: it turns solved once on coming back, the own row moves into the list, again once the result has reached the server', async () => {
  username = 'Me';
  await account.refreshAccount();
  players = answer([player(1, 'Ann'), waits('Me', 1, { me: true })]);
  await open();
  await week();
  await vi.waitFor(() => expect(rows()).toEqual(['Ann']));
  cleanup();
  save.absorb({ best: { 'daily-2026-12-16': 10 }, onTime: { 'daily-2026-12-16': true } });
  const shown: string[] = [];
  Element.prototype.scrollIntoView = function (this: Element) { shown.push(this.className); }; // (jsdom has none)
  await open('game');
  await week();
  // the week is brought into view, then the day itself
  await vi.waitFor(() => expect(shown).toEqual(['ui-daily-days', expect.stringContaining('crate-day')]));
  expect(days().map((d) => d.hasAttribute('data-fresh'))).toEqual([false, false, true, false, false, false, false]);
  expect(own()!.textContent).toContain('Solved · 2 days in a row'); // the server does not know yet
  players = answer([player(1, 'Me', { me: true }), player(2, 'Ann')]);
  account.setSync({ status: 'ok', at: Date.now() + 1 });
  await vi.waitFor(() => expect(rows()).toEqual(['You', 'Ann']));
  expect(own()).toBeNull();
  cleanup();
  await open('game');
  await week();
  expect(days().some((d) => d.hasAttribute('data-fresh'))).toBe(false);
  expect(shown).toHaveLength(2);
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

test('solved, but further down than the rows shown: the own row stays below, with its rank', async () => {
  username = 'Me';
  await account.refreshAccount();
  const many = Array.from({ length: 8 }, (_, i) => player(i + 1, `P${i + 1}`));
  players = answer([...many, player(9, 'Me', { me: true })]);
  await open();
  await vi.waitFor(() => expect(rows()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'You']));
  expect(document.querySelector('.ui-players-below .ui-players-rank')!.textContent).toBe('9');
});
