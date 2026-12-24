import { Route, Router } from '@solidjs/router';
import { render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import type { GameView, Today } from './game';
import { TodayStrip } from './TodayStrip';

// Pim is drawn on a canvas, which jsdom has not: what he is asked to look like is what counts here
vi.mock('../shared/ui/Pim', () => ({ Pim: (p: { mood: string; motion?: string }) => <i data-testid="pim" data-mood={p.mood} data-motion={p.motion} /> }));

const view = (today: Today): GameView => ({ ready: true, next: null, done: 0, total: 9, today, todayHref: '/x/daily/2026-12-23', tier: 'Hard', streak: 2 });
function strip(...days: (Today | null)[]) {
  window.history.replaceState(null, '', '/');
  const games = days.map((d, i) => ({ id: `g${i}`, title: `Game ${i}`, icon: 'package', path: `/g${i}`, view: d && view(d) }));
  return render(() => <Router><Route path="*" component={() => <TodayStrip games={games} />} /></Router>);
}
const signs = (c: HTMLElement) => [...c.querySelectorAll('.home-day')].map((d) => { const s = d.querySelector('.home-day-sign'); return !s ? null : s.querySelector('svg') ? 'tick' : s.textContent; });
const pim = () => { const { mood, motion } = screen.getByTestId('pim').dataset; return `${mood} ${motion}`; };

test('a tick for what is solved, "!" for what waits, nothing where there is none yet', () => {
  const { container } = strip('solved', 'open', 'none', null);
  expect(signs(container)).toEqual(['tick', '!', null, null]);
  expect(screen.getByRole('link', { name: /^Game 0: today’s challenge, solved/ }).getAttribute('href')).toBe('/x/daily/2026-12-23');
  screen.getByRole('link', { name: /^Game 1: today’s challenge, waiting/ });
  expect(screen.getByRole('link', { name: /^Game 3: today’s challenge is not there yet/ }).getAttribute('href')).toBe('/g3#daily'); // its part did not load
});

test.each([
  [['open', 'open'], 'idle bob'],
  [['solved', 'open'], 'happy bob'],
  [['solved', 'solved'], 'happy hop'],
  [['solved', null], 'happy bob'],
] as [(Today | null)[], string][])('Pim with %j: %s', (days, look) => {
  strip(...days);
  expect(pim()).toBe(look);
});

vi.mock('../shared/Festive', async (all) => ({ ...(await all<object>()), useGreeting: () => () => greeting }));
let greeting: { title: string; short: string; sub?: string } | null = null;
afterEach(() => { greeting = null; });
const words = (c: HTMLElement) => [...c.querySelectorAll('.home-today-text > *')].map((x) => x.textContent);

test('a holiday\u2019s greeting still says what the card is', () => {
  greeting = { title: 'Merry Christmas, everyone!', short: 'Merry Christmas!' };
  expect(words(strip('open').container)).toContain('Today’s challenges');
});

test('without a holiday it is said once', () => {
  expect(words(strip('open').container).filter((w) => w === 'Today’s challenges')).toHaveLength(1);
});
