import { render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Pim, type Mood } from './Pim';

test('he looks around as long as he is looking, whenever that starts', () => {
  vi.useFakeTimers();
  const [mood, setMood] = createSignal<Mood>('idle');
  const { unmount } = render(() => <Pim size={40} mood={mood()} />);
  expect(vi.getTimerCount()).toBe(0);
  setMood('looking');
  expect(vi.getTimerCount()).toBe(1);
  setMood('happy');
  expect(vi.getTimerCount()).toBe(0);
  unmount();
  vi.useRealTimers();
});
