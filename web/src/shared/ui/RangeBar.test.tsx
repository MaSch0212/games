import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { RangeBar, rangeName } from './RangeBar';

const TIERS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'].map((name) => ({ name }));
const SIZES = ['Small', 'Medium', 'Large'].map((name) => ({ name }));

function press(value: [number, number], stop: number, stops = TIERS) {
  const onChange = vi.fn();
  const { container } = render(() => <RangeBar label="Difficulty" fromLabel="Easiest" toLabel="Hardest" stops={stops} value={value} onChange={onChange} />);
  const slot = container.querySelector<HTMLElement>('.ui-range-slot')!;
  slot.getBoundingClientRect = () => new DOMRect(0, 0, 460, 44);
  const x = 22 + (416 / (stops.length - 1)) * stop;
  fireEvent(slot, new MouseEvent('pointerdown', { bubbles: true, clientX: x, button: 0 }));
  return onChange.mock.calls.at(-1)?.[0];
}

test.each([
  [[1, 3], 0, [0, 3]], [[1, 3], 4, [1, 4]], [[2, 2], 0, [0, 2]], [[2, 2], 4, [2, 4]], [[1, 3], 2, [2, 3]],
] as [[number, number], number, [number, number]][])('from %j a press on stop %i gives %j', (value, stop, want) => {
  expect(press(value, stop)).toEqual(want);
});

test('any number of stops', () => {
  const six = [...TIERS, { name: 'Beyond' }];
  expect(press([0, 3], 5, six)).toEqual([0, 5]);
});

test('keys move one end and never past the other', () => {
  const onChange = vi.fn();
  const { unmount } = render(() => <RangeBar label="Difficulty" fromLabel="Easiest" toLabel="Hardest" stops={TIERS} value={[1, 1]} onChange={onChange} />);
  fireEvent.input(screen.getByRole('slider', { name: 'Easiest' }), { target: { value: '2' } });
  expect(onChange).toHaveBeenLastCalledWith([1, 2]);
  unmount();
  render(() => <RangeBar label="Difficulty" fromLabel="Easiest" toLabel="Hardest" stops={TIERS} value={[1, 3]} onChange={onChange} />);
  fireEvent.input(screen.getByRole('slider', { name: 'Easiest' }), { target: { value: '4' } });
  expect(onChange).toHaveBeenLastCalledWith([3, 3]);
});

test('on a single stop the focus goes to the end that moves', () => {
  const [value, setValue] = createSignal<[number, number]>([1, 1]);
  render(() => <RangeBar label="Difficulty" fromLabel="Easiest" toLabel="Hardest" stops={TIERS} value={value()} onChange={setValue} />);
  const easiest = screen.getByRole('slider', { name: 'Easiest' });
  easiest.focus();
  fireEvent.input(easiest, { target: { value: '2' } });
  expect(value()).toEqual([1, 2]);
  expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Hardest' }));
});

test('its value in words', () => {
  expect(rangeName(TIERS, [1, 3])).toBe('Medium to Expert');
  expect(rangeName(SIZES, [2, 2])).toBe('Large');
});
