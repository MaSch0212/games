import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { Messages } from './Messages';

// a new version put off stays so for the visit, which here is one test
const pwa = vi.hoisted(() => ({ offer: (_: (() => void) | null) => {} }));
vi.mock('../shared/pwa', async () => {
  const { createSignal } = await import('solid-js');
  const [pendingUpdate, set] = createSignal<(() => void) | null>(null);
  pwa.offer = (apply) => { set(() => apply); };
  return { pendingUpdate, updateLater: () => set(null) };
});
// the first start's sound setup, over in most tests
const sound = vi.hoisted(() => ({ open: (_: boolean) => {} }));
vi.mock('../shared/SoundSetup', async () => {
  const { createSignal } = await import('solid-js');
  const [soundSetupOpen, set] = createSignal(false);
  sound.open = set;
  return { soundSetupOpen };
});
afterEach(() => { pwa.offer(null); sound.open(false); vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, 'standalone'); });

type Server = { providers?: string[]; profile?: { username?: string; usernameSkipped?: boolean } | null; onUsername?: (name: string) => Response };
/** `profile`: whose account it is; null or none: nobody is signed in. */
function serve(s: Server) {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: s.providers ?? ['google'] });
    if (url === '/api/account') return s.profile ? Response.json({ identities: [{ provider: 'google', name: 'Ann Real', email: 'ann@example.com' }], ...s.profile }) : new Response('{}', { status: 401 });
    if (url === '/api/account/username') {
      const body = JSON.parse(String(init?.body));
      sent.push(body);
      return s.onUsername?.(body.username) ?? Response.json({ username: body.username, usernameSkipped: !!body.skip && !body.username });
    }
    return new Response('no', { status: 404 });
  }));
  return sent;
}
function iphone() {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 20_0 like Mac OS X) AppleWebKit/605.1.15 Version/20.0 Mobile/15E148 Safari/604.1');
  Object.defineProperty(navigator, 'standalone', { value: false, configurable: true });
}
function open(address = '/') {
  window.history.replaceState(null, '', address);
  return render(() => <Router><Route path="/" component={() => <Messages />} /></Router>);
}
const title = () => screen.queryByRole('heading')?.textContent ?? null;
const close = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('one at a time: the result, the username, the new version, installing', async () => {
  serve({ profile: {} });
  await account.refreshAccount();
  pwa.offer(() => {});
  iphone();
  open('/?signin=ok');
  expect(screen.getAllByRole('heading')).toHaveLength(1);
  expect(title()).toBe('You are signed in');
  close('Close');
  await vi.waitFor(() => expect(title()).toBe('What should others call you?'));
  expect(location.search).toBe(''); // a reload does not say it again
  close('Close, stay without a username');
  await vi.waitFor(() => expect(title()).toBe('A new version is ready'));
  close('Later');
  await vi.waitFor(() => expect(title()).toBe('Put the games on your home screen'));
  close('Close');
  await vi.waitFor(() => expect(title()).toBeNull());
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the question about signing in comes before the new version, and only once', async () => {
  serve({ providers: ['google', 'apple'] });
  await account.refreshAccount();
  pwa.offer(() => {});
  const visit = open();
  expect(title()).toBe('Take your progress along?');
  const google = screen.getByRole('link', { name: 'Continue with Google' }) as HTMLAnchorElement;
  expect(google.getAttribute('href')).toBe('/api/auth/google/login?return=%2F');
  expect(google.rel).toContain('external'); // else the app's router takes the click and the provider never opens
  expect(screen.queryByRole('link', { name: /GitHub/ })).toBeNull();
  close('Play without signing in');
  await vi.waitFor(() => expect(title()).toBe('A new version is ready'));
  visit.unmount();
  account.reloadAccount();
  expect(account.shouldAsk()).toBe(false);
});

test('what was closed on this device before the cards came stays closed', async () => {
  localStorage.setItem('games.account.choice', '"skip"');
  localStorage.setItem('games.installHint', 'dismissed');
  account.reloadAccount();
  serve({});
  await account.refreshAccount();
  iphone();
  open();
  expect(title()).toBeNull();
});

test('a new version put off is not offered again in this visit', async () => {
  const apply = vi.fn();
  pwa.offer(apply);
  const first = open();
  fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
  expect(apply).toHaveBeenCalledOnce();
  close('Later');
  await vi.waitFor(() => expect(title()).toBeNull());
  first.unmount();
  open();
  expect(title()).toBeNull();
});

test('one that comes late waits for the next visit of the page', async () => {
  serve({});
  const first = open();
  await account.refreshAccount();
  pwa.offer(() => {});
  expect(account.shouldAsk()).toBe(true);
  expect(title()).toBeNull();
  first.unmount();
  open();
  expect(title()).toBe('Take your progress along?');
});

test('at the first start the question about signing in still comes while the sound setup covers the page, also in place of a lesser one', async () => {
  serve({});
  iphone();
  sound.open(true);
  open();
  expect(title()).toBe('Put the games on your home screen'); // nothing is known of the server yet
  await account.refreshAccount();
  await vi.waitFor(() => expect(title()).toBe('Take your progress along?'));
  sound.open(false);
  expect(title()).toBe('Take your progress along?');
});

test('an answer after the sound setup is closed waits for the next visit', async () => {
  serve({});
  sound.open(true);
  open();
  sound.open(false);
  await account.refreshAccount();
  expect(account.shouldAsk()).toBe(true);
  expect(title()).toBeNull();
});

test('signing in failed: Try again offers the sign-ins, whatever was answered before', async () => {
  localStorage.setItem('games.account.choice', '"skip"');
  account.reloadAccount();
  serve({});
  await account.refreshAccount();
  open('/?signin=failed');
  expect(title()).toBe('Signing in did not work');
  close('Try again');
  await vi.waitFor(() => expect(title()).toBe('Take your progress along?'));
  close('Play without signing in');
  await vi.waitFor(() => expect(title()).toBeNull());
});

test('a username is saved; a taken one is reported; the real name is never offered', async () => {
  let taken = true;
  const sent = serve({ profile: {}, onUsername: (name) => (taken ? new Response('{}', { status: 409 }) : Response.json({ username: name, usernameSkipped: false })) });
  await account.refreshAccount();
  const { container } = open();
  expect(container.textContent).not.toContain('Ann Real');
  const input = screen.getByLabelText('Username') as HTMLInputElement;
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
  expect(input.value).toBe('');
  expect(save.disabled).toBe(true);
  fireEvent.input(input, { target: { value: 'x' } });
  fireEvent.click(save); // it says why not
  expect((await screen.findByRole('alert')).textContent).toContain('Use 3 to 20 letters');
  fireEvent.input(input, { target: { value: '  Soko   Master ' } });
  fireEvent.click(save);
  expect((await screen.findByRole('alert')).textContent).toContain('taken');
  taken = false;
  fireEvent.click(save);
  await vi.waitFor(() => expect(title()).toBeNull());
  expect(account.username()).toBe('Soko Master');
  expect(sent).toHaveLength(2);
});
