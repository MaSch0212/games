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
      <Route path="/" component={() => <><ui.SettingsLink /><ui.SignInNotice /><ui.AccountPrompt /></>} />
    </Router>
  ));
}

test('without providers nothing of signing in shows', async () => {
  serve([]);
  await account.refreshAccount();
  page();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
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
