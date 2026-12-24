import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import * as account from './account';
import { UsernameField } from './UsernameField';

/** Signed in with this name; `answer`: what the server says to a new one. */
async function serve(username: string, answer?: (name: string) => Response) {
  const sent: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann Real', email: '' }], username });
    const body = JSON.parse(String(init?.body));
    sent.push(body.username);
    return answer?.(body.username) ?? Response.json({ username: body.username });
  }));
  await account.refreshAccount();
  return sent;
}
const input = () => screen.getByLabelText('Username') as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;

test('only a name by the rules is saved, by button or Enter, cleaned of its spaces; another one is told why', async () => {
  const sent = await serve(''), onSaved = vi.fn();
  render(() => <UsernameField onSaved={onSaved} onClose={() => {}} />);
  for (const bad of ['', 'ab', '_ab', 'a'.repeat(21)]) {
    fireEvent.input(input(), { target: { value: bad } });
    expect(save().disabled).toBe(!bad);
    fireEvent.keyDown(input(), { key: 'Enter' });
    if (bad) expect((await screen.findByRole('alert')).textContent).toContain('Use 3 to 20');
  }
  expect(sent).toEqual([]);
  fireEvent.input(input(), { target: { value: '  Soko   Master ' } });
  fireEvent.keyDown(input(), { key: 'Enter' });
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(sent).toEqual(['Soko Master']);
});

test.each([[409, 'taken'], [400, 'Use 3 to 20'], [500, 'did not work']])('what the server refuses (%i) stands at the field until something is typed', async (status, words) => {
  await serve('', () => new Response('{}', { status }));
  const onSaved = vi.fn();
  render(() => <UsernameField onSaved={onSaved} onClose={() => {}} start="Lena" />);
  fireEvent.click(save());
  expect((await screen.findByRole('alert')).textContent).toContain(words);
  expect(onSaved).not.toHaveBeenCalled();
  fireEvent.input(input(), { target: { value: 'Lena 2' } });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('who has a name can change or remove it', async () => {
  const sent = await serve('Robin'), onSaved = vi.fn();
  render(() => <UsernameField onSaved={onSaved} onClose={() => {}} start="Robin" />);
  expect(input().value).toBe('Robin');
  expect(save().disabled).toBe(true); // nothing changed yet
  fireEvent.click(screen.getByRole('button', { name: 'Remove my username' }));
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(sent).toEqual(['']);
  expect(account.username()).toBeNull();
});

test('the cross and Escape close it; Escape closes nothing around it', async () => {
  await serve('');
  const onClose = vi.fn(), around = vi.fn();
  document.addEventListener('keydown', around);
  render(() => <UsernameField onClose={onClose} />);
  expect(screen.queryByRole('button', { name: 'Remove my username' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close, stay without a username' }));
  fireEvent.keyDown(input(), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
  expect(around).not.toHaveBeenCalled();
  document.removeEventListener('keydown', around);
});
