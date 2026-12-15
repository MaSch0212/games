import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { AchievementsPage } from './AchievementsPage';
import { achievements, type Def } from './store';
import { AchievementToast } from './Toast';

const def = (name: string, goals: number[], hidden = false): Def => ({
  id: 'sokoban.' + name, game: 'sokoban', group: 'g', icon: 'star', hidden,
  tiers: goals.map((goal, i) => ({ medal: (['bronze', 'silver', 'gold'] as const)[i], goal })),
  title: () => 'Title ' + name, text: (n) => `Do ${name} ${n} times`,
});

function serve() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/games.json') return Response.json([{ id: 'sokoban', title: 'Sokoban', icon: 'package' }]);
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/achievements/stats') return Response.json({ players: { sokoban: 8, global: 10 }, earned: { 'sokoban.wins': [4, 1] } });
    return new Response('no', { status: 404 });
  }));
}

test('the page lists the achievements with their medals, progress and how many players hold them', async () => {
  serve();
  await account.refreshAccount();
  const values: Record<string, number> = { 'sokoban.wins': 7, 'sokoban.secret': 0 };
  achievements.register({
    game: 'sokoban', defs: [def('wins', [5, 10, 20]), def('secret', [1], true)], counters: [],
    groups: [{ id: 'g', title: () => 'Group' }], ready: async () => {}, values: () => values,
  });
  await achievements.check();
  window.history.replaceState(null, '', '/achievements#sokoban');
  render(() => (
    <Router root={(p) => <>{p.children}<AchievementToast /></>}>
      <Route path="/achievements" component={AchievementsPage} />
    </Router>
  ));
  const card = await vi.waitFor(() => {
    const c = document.querySelector<HTMLElement>('[data-id="sokoban.wins"]');
    if (!c) throw new Error('not there yet');
    return c;
  });
  expect(card.dataset.medal).toBe('bronze');
  expect(card.textContent).toContain('Title wins');
  expect(card.textContent).toContain('7 of 10');
  expect(card.textContent).toContain('Do wins 10 times');
  await vi.waitFor(() => expect(card.textContent).toContain('50%')); // 4 of 8 players hold bronze
  expect(card.textContent).toContain('13%');
  // a secret stays one until earned
  const secret = document.querySelector<HTMLElement>('[data-id="sokoban.secret"]')!;
  expect(secret.textContent).toContain('Secret achievement');
  expect(secret.textContent).not.toContain('Title secret');

  // the first check gave what was there without fuss: one welcome
  expect(screen.getByRole('status').textContent).toContain('You already earned an achievement');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  values['sokoban.secret'] = 1;
  await achievements.check();
  const toast = await screen.findByRole('status');
  expect(toast.textContent).toContain('Bronze achievement unlocked');
  expect(toast.textContent).toContain('Title secret');
  expect(secret.textContent).toContain('Title secret');

  fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
  const summary = await vi.waitFor(() => {
    const s = document.querySelector<HTMLElement>('.ach-summary');
    if (!s) throw new Error('not there yet');
    return s;
  });
  // 2 game achievements and the ones over all games
  expect(summary.textContent).toMatch(/2 of \d+ achievements/);
  expect(within(document.querySelector('.ach-recent')!).getAllByRole('listitem').length).toBeGreaterThan(0);
});
