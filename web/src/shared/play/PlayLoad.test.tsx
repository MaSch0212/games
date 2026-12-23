import { createMemoryHistory, MemoryRouter, Route } from '@solidjs/router';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { asked, Gone, PlayLoad } from './PlayLoad';

afterEach(() => vi.useRealTimers());
const show = (load: () => Promise<string | null>, others = { href: '/other', label: 'Workshop' }) => {
  const history = createMemoryHistory();
  render(() => (
    <MemoryRouter history={history}>
      <Route path="/" component={() => <PlayLoad of="a" load={load} back={{ href: '/levels', label: 'Levels' }} level={{ kind: 'Level', name: '60' }} game="crates" others={others}>{(l) => <p>board {l}</p>}</PlayLoad>} />
      <Route path="*" component={() => <p>elsewhere</p>} />
    </MemoryRouter>
  ));
  return history;
};

test('a level that is there at once shows no waiting', async () => {
  show(async () => 'x');
  await screen.findByText('board x');
  expect(screen.queryByRole('status')).toBeNull();
});

test('after 300 ms the frame stands there with Pim waiting, then the level', async () => {
  vi.useFakeTimers();
  let done!: (l: string) => void;
  show(() => new Promise((r) => { done = r; }));
  await vi.advanceTimersByTimeAsync(200);
  expect(document.querySelector('.ui-play')).toBeNull();
  await vi.advanceTimersByTimeAsync(200);
  expect(screen.getByRole('status').textContent).toBe('Loading the level…');
  expect(screen.getByRole('heading').textContent).toContain('Level 60');
  expect(screen.getAllByRole('link', { name: /Levels/ })).toHaveLength(1);
  done('x');
  await vi.advanceTimersByTimeAsync(10);
  screen.getByText('board x');
  expect(document.querySelector('.ui-play')).toBeNull();
});

test('a level that did not load says so in plain words and can be tried again', async () => {
  const load = vi.fn(async (): Promise<string> => { if (load.mock.calls.length < 3) throw new Error('HTTP 502 at /x.json'); return 'x'; });
  show(load);
  const card = await screen.findByRole('alert');
  expect(card.textContent).toContain('This level didn’t load');
  expect(card.textContent).not.toContain('502');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' })); // failed again: still there
  await screen.findByText('board x');
});

test('More is there without a board, with what needs none', async () => {
  show(async () => { throw new Error('offline'); });
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  screen.getByRole('button', { name: 'Settings' });
  for (const name of ['Restart', 'Help', 'Keep playing']) expect(screen.queryByRole('button', { name })).toBeNull();
});

test('a shared level that is gone says so and leads to the others', async () => {
  const history = show(async () => { throw new Gone(); });
  const card = await screen.findByRole('alert');
  expect(card.textContent).toContain('This level isn’t there any more');
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Other levels' }));
  await screen.findByText('elsewhere');
  expect(history.get()).toBe('/other');
});

test('asked: a level missing from a list that could not be asked for did not load; from one that could, there is none', async () => {
  await expect(asked(Promise.resolve(null), () => 'offline')).rejects.toThrow();
  expect(await asked(Promise.resolve(null), () => 'ok')).toBeNull();
  expect(await asked(Promise.resolve('x'), () => 'offline')).toBe('x');
});

test('settings opened while the level loads stay open when it arrives; it is there once they are closed', async () => {
  let done!: (l: string) => void;
  show(() => new Promise((r) => { done = r; }));
  fireEvent.click(await screen.findByRole('button', { name: 'More' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  const settings = await screen.findByRole('dialog');
  done('x');
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.getByRole('dialog')).toBe(settings);
  expect(screen.queryByText('board x')).toBeNull();
  fireEvent.keyDown(settings, { key: 'Escape' });
  await screen.findByText('board x');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.querySelector('.ui-play')).toBeNull();
});
