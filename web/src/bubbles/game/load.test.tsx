// What Bubbles' pages do when the level they lead to is not on the device: asked for, not loaded, or gone.
import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { DailyGamePage } from './DailyGamePage';
import { HolidayGamePage } from './HolidayGamePage';
import { SharedGamePage } from './WorkshopGamePage';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
const open = (path: string) => {
  window.history.replaceState(null, '', path);
  render(() => (
    <Router>
      <Route path="/bubbles/daily/:date" component={DailyGamePage} /><Route path="/bubbles/holiday/:id" component={HolidayGamePage} />
      <Route path="/bubbles/shared/:id" component={SharedGamePage} /><Route path="*" component={() => <p>elsewhere</p>} />
    </Router>
  ));
};

for (const [what, path, back] of [['daily', '/bubbles/daily/2026-01-05', '/bubbles#daily'], ['holiday', '/bubbles/holiday/nope', '/bubbles#holidays'], ['shared', '/bubbles/shared/nope', '/bubbles#workshop']]) {
  test(`without a connection a ${what} level says it did not load, and can be tried again`, async () => {
    const fetched = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', fetched);
    open(path);
    await screen.findByText('This level didn’t load');
    expect(screen.getByRole('link', { name: /^Back/ }).getAttribute('href')).toBe(back);
    const before = fetched.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await vi.waitFor(() => expect(fetched.mock.calls.length).toBeGreaterThan(before));
  });
}

test('a shared level that was taken back says so', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels: [] }))));
  open('/bubbles/shared/nope');
  await screen.findByText('This level isn’t there any more');
  expect(screen.getByRole('link', { name: 'Other levels' }).getAttribute('href')).toBe('/bubbles#workshop');
});

test('a day that has none leads back to the challenges', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels: [] }))));
  open('/bubbles/daily/2026-01-05');
  await screen.findByText('elsewhere');
});
