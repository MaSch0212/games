// What Jewels' pages do when the level they lead to is not on the device: asked for, not loaded, or gone.
import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { DailyGamePage } from './DailyGamePage';
import { HolidayGamePage } from './HolidayGamePage';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
const open = (path: string) => {
  window.history.replaceState(null, '', path);
  render(() => (
    <Router>
      <Route path="/jewels/daily/:date" component={DailyGamePage} /><Route path="/jewels/holiday/:id" component={HolidayGamePage} />
      <Route path="*" component={() => <p>elsewhere</p>} />
    </Router>
  ));
};

for (const [what, path, back] of [['daily', '/jewels/daily/2026-01-05', '/jewels#daily'], ['holiday', '/jewels/holiday/nope', '/jewels#holidays']]) {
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

test('a day that has none leads back to the challenges', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels: [] }))));
  open('/jewels/daily/2026-01-05');
  await screen.findByText('elsewhere');
});
