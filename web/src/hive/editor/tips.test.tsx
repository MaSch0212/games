import { cleanup, render } from '@solidjs/testing-library';
import { afterEach, expect, test } from 'vitest';
import { tipCards } from './tips';

afterEach(cleanup);

test('five cards, each with a picture and a text of its own', () => {
  const cards = tipCards();
  expect(cards).toHaveLength(5);
  expect(new Set(cards.map((c) => c.text)).size).toBe(5);
  for (const c of cards) {
    const { container } = render(() => <>{c.scene()}</>);
    expect(container.querySelector('.hive-how')).toBeTruthy();
    expect(c.text).not.toMatch(/^edTip/);
    cleanup();
  }
});
