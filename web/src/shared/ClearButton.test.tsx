import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { ClearButton } from './ClearButton';

afterEach(() => vi.useRealTimers());

test('a board with something on it is cleared by a second press, as Restart asks', () => {
  vi.useFakeTimers();
  const onClear = vi.fn();
  render(() => <ClearButton label="Clear" confirm="Sure?" empty={false} onClear={onClear} />);
  const btn = screen.getByRole('button', { name: 'Clear' });
  fireEvent.click(btn);
  expect(onClear).not.toHaveBeenCalled();
  expect(btn.classList.contains('armed')).toBe(true);
  expect(screen.getByRole('button', { name: 'Sure?' })).toBe(btn);
  fireEvent.click(btn);
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(btn.classList.contains('armed')).toBe(false);
  // armed, then left alone: it forgets after 3 seconds
  fireEvent.click(btn);
  vi.advanceTimersByTime(3100);
  expect(btn.classList.contains('armed')).toBe(false);
  fireEvent.click(btn);
  expect(onClear).toHaveBeenCalledTimes(1);
});

test('an empty board needs no second press', () => {
  const onClear = vi.fn();
  render(() => <ClearButton label="Clear" confirm="Sure?" empty onClear={onClear} />);
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onClear).toHaveBeenCalledTimes(1);
});
