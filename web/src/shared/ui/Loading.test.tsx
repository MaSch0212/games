import { render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Loading, Skeleton } from './Loading';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function open() {
  const [on, setOn] = createSignal(true);
  const { container } = render(() => <Loading when={on()} label="Loading the levels" shapes={<Skeleton height={40} />}><p>levels</p></Loading>);
  return { setOn, shapes: () => container.querySelector('.ui-skeleton') };
}

test('loading that ends quickly shows nothing', () => {
  const { setOn, shapes } = open();
  vi.advanceTimersByTime(299);
  expect([shapes(), screen.queryByRole('status'), screen.queryByText('levels')]).toEqual([null, null, null]);
  setOn(false);
  expect(screen.getByText('levels')).toBeTruthy();
  vi.advanceTimersByTime(1000);
  expect(shapes()).toBeNull();
});

test('loading that takes longer shows its shapes and says so', () => {
  const { setOn, shapes } = open();
  vi.advanceTimersByTime(300);
  expect(shapes()!.closest('[aria-hidden="true"]')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Loading the levels');
  setOn(false);
  expect(shapes()).toBeNull();
  setOn(true);
  expect(shapes()).toBeNull(); // each time anew
});
