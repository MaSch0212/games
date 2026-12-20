import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { HeadActions } from './HeadActions';

/** jsdom lays nothing out: each button is 40 wide, the corner as wide as given */
function layout(corner: number) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('.head-btn, .head-more') ? 40 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList.contains('head-actions') ? corner : 0; });
}
afterEach(() => vi.restoreAllMocks());

const help = () => ({ icon: 'help', label: 'Help', title: 'How to play', onClick: vi.fn() });
const actions = () => [
  { icon: 'podium', label: 'Results', title: 'How players did', onClick: vi.fn() },
  { icon: 'pencil', label: 'Edit a copy', title: 'Open a copy of this level in the editor', onClick: vi.fn() },
];
const names = () => [...document.querySelectorAll('.head-actions > *')].map((e) => e.getAttribute('aria-label') ?? e.querySelector('button')!.getAttribute('aria-label'));

test('with room, every button shows, Help last', () => {
  layout(200);
  render(() => <header><HeadActions help={help()} actions={actions()} more="More" /></header>);
  expect(names()).toEqual(['How players did', 'Open a copy of this level in the editor', 'How to play']);
});

test('without room, the level\'s buttons fold into More, whose menu runs them; Help stays beside it', () => {
  layout(100);
  const a = actions();
  render(() => <header><HeadActions help={help()} actions={a} more="More" /></header>);
  expect(names()).toEqual(['More', 'How to play']);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  const items = screen.getAllByRole('menuitem');
  expect(items.map((i) => i.textContent?.trim())).toEqual(['How players did', 'Open a copy of this level in the editor']);
  fireEvent.click(items[1]);
  expect([a[1].onClick.mock.calls.length, screen.queryByRole('menu')]).toEqual([1, null]);
});

test('Escape closes the menu and gives the focus back to More', () => {
  layout(100);
  render(() => <header><HeadActions help={help()} actions={actions()} more="More" /></header>);
  const more = screen.getByRole('button', { name: 'More' });
  fireEvent.click(more);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect([screen.queryByRole('menu'), document.activeElement]).toEqual([null, more]);
});

test('the header keeps room for the folded corner on its right', () => {
  layout(100);
  render(() => <header><HeadActions help={help()} actions={actions()} more="More" /></header>);
  expect(document.querySelector('header')!.style.getPropertyValue('--corner')).toBe('80px'); // More and Help (no gap in jsdom)
});
