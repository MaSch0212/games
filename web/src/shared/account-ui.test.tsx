import { Route, Router } from '@solidjs/router';
import { render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from './account';
import * as ui from './account-ui';

beforeEach(() => account.reloadAccount());

function serve(providers: string[], signedIn = false) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/auth/providers') return Response.json({ providers });
    if (url === '/api/account') return signedIn ? Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] }) : new Response('{}', { status: 401 });
    return new Response('no', { status: 404 });
  }));
}

function page() {
  window.history.replaceState(null, '', '/');
  render(() => (
    <Router>
      <Route path="/" component={() => <><ui.HeadLinks /><ui.SignInNotice /></>} />
    </Router>
  ));
}

test('without providers nothing of signing in or the leaderboard shows', async () => {
  serve([]);
  await account.refreshAccount();
  page();
  expect(screen.queryByRole('link', { name: 'Leaderboard' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Settings' })).toBeTruthy(); // for the language
});

test('the way back from the provider is reported', async () => {
  serve(['google'], true);
  await account.refreshAccount();
  window.history.replaceState(null, '', '/?signin=failed');
  render(() => <Router><Route path="/" component={ui.SignInNotice} /></Router>);
  expect(screen.getByRole('status').textContent).toContain('did not work');
});

function serveAccount(profile: { username?: string; usernameSkipped?: boolean }) {
  const calls: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann Real', email: 'ann@example.com' }], ...profile });
    if (url === '/api/account/username') {
      const body = JSON.parse(String(init?.body));
      calls.push(body);
      return Response.json({ username: body.username, usernameSkipped: !!body.skip && !body.username });
    }
    return new Response('no', { status: 404 });
  }));
  return calls;
}

test('"No username" is told the server and remembered', async () => {
  const calls = serveAccount({ username: '', usernameSkipped: false });
  await account.refreshAccount();
  expect(account.shouldAskUsername()).toBe(true);
  await account.skipUsername();
  expect(calls).toEqual([{ username: '', skip: true }]);
  account.reloadAccount();
  expect(account.shouldAskUsername()).toBe(false);
});

test('a player who already has a username, or said no, is not asked', async () => {
  serveAccount({ username: 'Ann' });
  await account.refreshAccount();
  expect(account.shouldAskUsername()).toBe(false);
  serveAccount({ usernameSkipped: true });
  await account.refreshAccount();
  expect(account.shouldAskUsername()).toBe(false);
});
