import { render } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { Avatar } from './Avatar';

test('the first letter, in a colour that stays with the name whatever its case', () => {
  const { container } = render(() => <><Avatar name="ärni" /><Avatar name="Ärni" size={60} /><Avatar name="Bob" /></>);
  const [a, b, c] = [...container.querySelectorAll<HTMLElement>('.ui-avatar')];
  expect([a, b, c].map((x) => x.textContent)).toEqual(['Ä', 'Ä', 'B']);
  const hue = (x: HTMLElement) => x.style.getPropertyValue('--hue');
  expect(hue(a)).toBe(hue(b));
  expect(hue(c)).not.toBe(hue(a));
  expect([a, b].map((x) => x.style.getPropertyValue('--avatar'))).toEqual(['', '60px']);
  expect(a.getAttribute('aria-hidden')).toBe('true'); // the name stands beside it
});
