import { render } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { VirtualGrid } from './VirtualGrid';

// jsdom lays nothing out: the style sheet's columns, a tile's height and the grid's width are made up here
let columns = 10, width = 800, resized = () => {};
vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { resized = f; } observe() {} disconnect() {} });

test('another width counts the columns anew at once, without starting over with the first tiles', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({ gridTemplateColumns: Array(columns).fill('70px').join(' '), rowGap: '10px' }) as CSSStyleDeclaration);
  const { container } = render(() => <VirtualGrid class="tiles" items={Array.from({ length: 1000 }, (_, i) => i)}>{(i) => <i>{i}</i>}</VirtualGrid>);
  const box = container.firstElementChild as HTMLElement, tiles = () => container.querySelectorAll('i').length;
  expect(box.style.height).toBe('6990px'); // 100 rows of 60 and the gaps between them
  const before = tiles();
  columns = 8; width = 640;
  resized();
  expect(box.style.height).toBe('8740px');
  expect(tiles()).toBe((before / 10) * 8); // as many rows as before
});
