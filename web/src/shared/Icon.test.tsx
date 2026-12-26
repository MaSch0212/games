import { afterEach, expect, test } from 'vitest';
import { render } from '@solidjs/testing-library';
import { Icon, showIcons } from './Icon';
import sprite from './icons.svg?raw';

afterEach(() => { document.body.innerHTML = ''; });

test('an icon is drawn from the page itself, not from a file', () => {
  showIcons();
  const { container } = render(() => <Icon name="star" />);
  const href = container.querySelector('use')!.getAttribute('href')!;
  expect(href[0]).toBe('#');
  expect(document.querySelector(href)?.tagName).toBe('symbol');
});

test('every icon has a name of its own', () => {
  const names = [...sprite.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]);
  expect(names.length).toBeGreaterThan(50);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
