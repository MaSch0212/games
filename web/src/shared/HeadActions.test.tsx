import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import type { JSX } from 'solid-js';
import { HeadActions } from './HeadActions';

/** jsdom lays nothing out: each button is 40 wide, the back link and the title 0, the header as wide as the room given */
function layout(room: number) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('.head-btn, .head-more') ? 40 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.tagName === 'HEADER' ? room : 0; });
}
/** a game's header: the back link, the title, the corner */
const Head = (p: { children: JSX.Element }) => <header><a class="back" href="/" /><h1>Level 1</h1>{p.children}</header>;
afterEach(() => vi.restoreAllMocks());

const help = () => ({ icon: 'help', label: 'Help', title: 'How to play', onClick: vi.fn() });
const actions = () => [
  { icon: 'podium', label: 'Results', title: 'How players did', onClick: vi.fn() },
  { icon: 'pencil', label: 'Edit a copy', title: 'Open a copy of this level in the editor', onClick: vi.fn() },
];
const names = () => [...document.querySelectorAll('.head-actions > *')].map((e) => e.getAttribute('aria-label') ?? e.querySelector('button')!.getAttribute('aria-label'));

test('with room, every button shows, Help last', () => {
  layout(200);
  render(() => <Head><HeadActions help={help()} actions={actions()} more="More" /></Head>);
  expect(names()).toEqual(['How players did', 'Open a copy of this level in the editor', 'How to play']);
});

test('without room, the level\'s buttons fold into More, whose menu runs them; Help stays beside it', () => {
  layout(90);
  const a = actions();
  render(() => <Head><HeadActions help={help()} actions={a} more="More" /></Head>);
  expect(names()).toEqual(['More', 'How to play']);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  const items = screen.getAllByRole('menuitem');
  expect(items.map((i) => i.textContent?.trim())).toEqual(['How players did', 'Open a copy of this level in the editor']);
  fireEvent.click(items[1]);
  expect([a[1].onClick.mock.calls.length, screen.queryByRole('menu')]).toEqual([1, null]);
});

test('Escape closes the menu and gives the focus back to More', () => {
  layout(90);
  render(() => <Head><HeadActions help={help()} actions={actions()} more="More" /></Head>);
  const more = screen.getByRole('button', { name: 'More' });
  fireEvent.click(more);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect([screen.queryByRole('menu'), document.activeElement]).toEqual([null, more]);
});

test('with room for one button only, Help goes into More too: More alone is left', () => {
  layout(60);
  const h = help();
  render(() => <Head><HeadActions help={h} actions={actions().slice(1)} more="More" /></Head>);
  expect(names()).toEqual(['More']);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  const items = screen.getAllByRole('menuitem');
  expect(items.map((i) => i.textContent?.trim())).toEqual(['Open a copy of this level in the editor', 'How to play']);
  fireEvent.click(items[1]);
  expect(h.onClick.mock.calls.length).toBe(1);
});

test('one more button than Help folds straight to More alone (More and Help would take as much room)', () => {
  layout(70);
  render(() => <Head><HeadActions help={help()} actions={actions().slice(1)} more="More" /></Head>);
  expect(names()).toEqual(['More']);
});

test('the header keeps room on its right for the smallest corner: More alone', async () => {
  layout(60);
  render(() => <Head><HeadActions help={help()} actions={actions()} more="More" /></Head>);
  await vi.waitFor(() => expect(document.querySelector('header')!.style.getPropertyValue('--corner')).toBe('40px')); // measured once shown
});

test('the back link loses its name before the level\'s buttons fold, and keeps it while there is room', async () => {
  let room = 200;
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.matches('.head-btn, .head-more')) return 40;
    if (this.matches('.back')) return this.closest('header')!.classList.contains('back-small') ? 40 : 100;
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.tagName === 'HEADER' ? room : 0; });
  render(() => <Head><HeadActions help={help()} actions={actions()} more="More" /></Head>);
  const head = document.querySelector('header')!;
  // 100 + 120 does not fit in 200, 40 + 120 does: every button, the back link as its arrow
  await vi.waitFor(() => expect([head.classList.contains('back-small'), names().length]).toEqual([true, 3]));
});
