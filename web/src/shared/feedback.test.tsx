import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { closeFeedback, feedbackOn, loadSent, openFeedback, refreshFeedback, sentHere } from './feedback';
import { FeedbackHost } from './FeedbackDialog';

vi.mock('./ui/Pim', () => ({ Pim: () => null })); // drawn on a canvas, which jsdom has not

type Reply = { status?: number; body?: unknown } | 'offline';
/** Answers by address; returns the bodies posted. */
function serve(replies: Record<string, Reply>) {
  const posted: any[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') posted.push(JSON.parse(String(init.body)));
    const r = replies[url] ?? { status: 404 };
    if (r === 'offline') throw new TypeError('offline');
    return Response.json(r.body ?? {}, { status: r.status ?? 200 });
  }));
  return posted;
}
afterEach(async () => {
  closeFeedback();
  serve({ '/api/feedback': { body: { enabled: false } } });
  await refreshFeedback();
  vi.unstubAllGlobals();
});
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

test('there is feedback only when the server says so, and that is known offline too', async () => {
  serve({ '/api/feedback': { body: { enabled: true } } });
  await refreshFeedback();
  expect(feedbackOn()).toBe(true);
  serve({ '/api/feedback': 'offline' });
  await refreshFeedback();
  expect(feedbackOn()).toBe(true);
});

test('it says that it is public, shows what is sent along and sends it with the level', async () => {
  const posted = serve({ '/api/feedback': { status: 201, body: { number: 7, url: 'https://github.com/o/r/issues/7', kept: false } }, '/api/feedback/states': { body: { states: { 7: 'done' } } } });
  render(() => <FeedbackHost />);
  openFeedback({ place: 'Play area', game: 'crates', level: 'Level 3', state: { moves: 'lr', cells: Uint8Array.of(1, 2) } });
  expect(await screen.findByText('Everyone can read this on GitHub, for good.')).toBeTruthy();
  expect(screen.getByText(/without your name/)).toBeTruthy();
  expect(screen.getByText('Level 3')).toBeTruthy();
  expect(screen.getByText('{"moves":"lr","cells":[1,2]}')).toBeTruthy();
  expect(button('Post publicly').disabled).toBe(true); // nothing said yet
  fireEvent.click(screen.getByRole('radio', { name: 'I have an idea' }));
  type('In one line', 'A longer level');
  type('More about it', 'Much longer');
  fireEvent.click(button('Post publicly'));
  expect((await screen.findByRole('link', { name: 'See it on GitHub' })).getAttribute('href')).toBe('https://github.com/o/r/issues/7');
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({ kind: 'change', title: 'A longer level', text: 'Much longer', game: 'Crates', state: { moves: 'lr', cells: [1, 2] } });
  expect(posted[0].details.map((d: string[]) => d[0])).toEqual(['Opened from', 'Game', 'Level', 'Page', 'Version', 'Browser', 'Language', 'Window', 'Screen', 'Pixel density', 'Layout', 'Input']);
  // without an account the browser keeps it
  expect(sentHere()).toMatchObject([{ number: 7, title: 'A longer level', kind: 'change' }]);
  expect(await loadSent()).toMatchObject([{ number: 7, state: 'done' }]);
});

test('what was typed stays when it cannot be sent, and when the dialog is closed', async () => {
  serve({ '/api/feedback': 'offline' });
  render(() => <FeedbackHost />);
  openFeedback({ place: 'Home page' });
  await screen.findByRole('dialog');
  type('In one line', 'It broke');
  fireEvent.click(button('Post publicly'));
  expect((await screen.findByRole('alert')).textContent).toContain('No connection');
  fireEvent.click(button('Cancel'));
  expect(screen.queryByRole('dialog')).toBeNull();
  openFeedback({ place: 'Home page' });
  expect((await screen.findByLabelText('In one line') as HTMLInputElement).value).toBe('It broke');
  serve({ '/api/feedback': { status: 429 } });
  fireEvent.click(button('Post publicly'));
  expect((await screen.findByRole('alert')).textContent).toContain('later');
  // the account keeps it: this browser does not
  serve({ '/api/feedback': { status: 201, body: { number: 8, url: 'https://github.com/o/r/issues/8', kept: true } } });
  fireEvent.click(button('Try again'));
  await screen.findByText('Thank you!');
  expect(sentHere()).toEqual([]);
});
