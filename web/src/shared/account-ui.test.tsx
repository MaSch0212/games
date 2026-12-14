import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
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
      <Route path="/" component={() => <><ui.HeadLinks /><ui.SignInNotice /><ui.AccountPrompt /></>} />
    </Router>
  ));
}

test('without providers nothing of signing in or the leaderboard shows', async () => {
  serve([]);
  await account.refreshAccount();
  page();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Leaderboard' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Settings' })).toBeTruthy(); // for the language
});

test('the first start asks once; playing without an account is remembered', async () => {
  serve(['google', 'apple']);
  await account.refreshAccount();
  page();
  expect(screen.getByRole('dialog')).toBeTruthy();
  const google = screen.getByRole('link', { name: 'Continue with Google' }) as HTMLAnchorElement;
  expect(google.getAttribute('href')).toBe('/api/auth/google/login?return=%2F');
  expect(google.rel).toContain('external'); // else the app's router takes the click and the provider never opens
  expect(screen.queryByRole('link', { name: /GitHub/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play without signing in' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('link', { name: 'Settings' })).toBeTruthy();

  account.reloadAccount();
  expect(account.shouldAsk()).toBe(false); // remembered across starts
});

test('a signed-in player is not asked, and the way back from the provider is reported', async () => {
  serve(['google'], true);
  await account.refreshAccount();
  window.history.replaceState(null, '', '/?signin=failed');
  render(() => <Router><Route path="/" component={() => <><ui.SignInNotice /><ui.AccountPrompt /></>} /></Router>);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('did not work');
});

function serveAccount(profile: { username?: string; usernameSkipped?: boolean }, onUsername?: (body: Record<string, unknown>) => Response) {
  const calls: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann Real', email: 'ann@example.com' }], ...profile });
    if (url === '/api/account/username') {
      const body = JSON.parse(String(init?.body));
      calls.push(body);
      return onUsername?.(body) ?? Response.json({ username: body.username, usernameSkipped: !!body.skip && !body.username });
    }
    return new Response('no', { status: 404 });
  }));
  return calls;
}

function usernamePage() {
  window.history.replaceState(null, '', '/');
  render(() => <Router><Route path="/" component={() => <><ui.AccountPrompt /><ui.UsernamePrompt /></>} /></Router>);
}

test('a signed-in player without a username is asked once; "No username" is remembered', async () => {
  const calls = serveAccount({ username: '', usernameSkipped: false });
  await account.refreshAccount();
  usernamePage();
  const dialog = screen.getByRole('dialog', { name: 'Choose a username' });
  expect(dialog.textContent).not.toContain('Ann Real'); // the real name is never offered as the username
  expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'No username' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await vi.waitFor(() => expect(calls).toEqual([{ username: '', skip: true }]));
  account.reloadAccount();
  expect(account.shouldAskUsername()).toBe(false);
});

test('a chosen username is saved; a taken one is reported', async () => {
  let taken = true;
  serveAccount({}, (body) => (taken ? new Response('{}', { status: 409 }) : Response.json({ username: body.username, usernameSkipped: false })));
  await account.refreshAccount();
  usernamePage();
  const input = screen.getByLabelText('Username') as HTMLInputElement;
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
  fireEvent.input(input, { target: { value: 'x' } });
  expect(save.disabled).toBe(true);
  fireEvent.input(input, { target: { value: '  Soko   Master ' } });
  fireEvent.click(save);
  expect((await screen.findByRole('alert')).textContent).toContain('taken');
  taken = false;
  fireEvent.click(save);
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(account.username()).toBe('Soko Master');
});

test('a player who already has a username, or said no, is not asked', async () => {
  serveAccount({ username: 'Ann' });
  await account.refreshAccount();
  usernamePage();
  expect(screen.queryByRole('dialog')).toBeNull();
  serveAccount({ usernameSkipped: true });
  await account.refreshAccount();
  expect(account.shouldAskUsername()).toBe(false);
});
