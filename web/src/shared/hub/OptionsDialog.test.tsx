import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import type { EndlessOptions } from './options';
import { OptionsDialog, summary, type OptionsOf } from './OptionsDialog';

const of: OptionsOf = {
  features: { title: 'Features', items: ['Ice', 'Doors', 'Lasers', 'Keys', 'Holes', 'Paint'].map((name) => ({ id: name.toLowerCase(), name })) },
  sizes: ['Small', 'Medium', 'Large', 'Huge'],
  cells: [{ id: 'hex', name: 'Hexagons' }, { id: 'oct', name: 'Octagons' }],
  pictures: () => ({}),
};
const start: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 3], tilings: ['hex', 'oct'] };

function open(value: Partial<EndlessOptions> = {}, hint?: string) {
  const onSave = vi.fn(), onClose = vi.fn();
  render(() => <OptionsDialog of={of} value={{ ...start, ...value }} start={start} hint={hint} onSave={onSave} onClose={onClose} />);
  return { onSave, onClose };
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const way = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const tile = (name: string) => screen.getByRole('checkbox', { name });
const isOn = (name: string) => tile(name).getAttribute('aria-checked') === 'true';

test('Surprise me: everything may come, a tap takes it out, and the line counts', () => {
  const { onSave } = open();
  expect(screen.getByText('All 6 may come')).toBeTruthy();
  fireEvent.click(tile('Ice'));
  expect(isOn('Ice')).toBe(false);
  expect(screen.getByText('5 of 6 may come')).toBeTruthy();
  press('None');
  expect(screen.getByText('None may come')).toBeTruthy();
  press('All');
  fireEvent.click(tile('Doors'));
  press('Save');
  expect(onSave).toHaveBeenCalledExactlyOnceWith({ ...start, off: ['doors'] });
});

test('each way keeps its own choice', () => {
  const { onSave } = open({ off: ['ice'] });
  way('Only my pick');
  expect(screen.getByText('Nothing picked')).toBeTruthy();
  fireEvent.click(tile('Lasers'));
  fireEvent.click(tile('Doors'));
  expect(screen.getByText('2 picked')).toBeTruthy();
  way('Surprise me');
  expect([isOn('Ice'), isOn('Doors')]).toEqual([false, true]);
  way('Only my pick');
  expect([isOn('Ice'), isOn('Doors')]).toEqual([false, true]);
  press('Save');
  expect(onSave).toHaveBeenCalledWith({ ...start, mode: 'pick', off: ['ice'], pick: ['doors', 'lasers'] });
});

test('closing saves nothing', () => {
  const { onSave, onClose } = open();
  fireEvent.click(tile('Ice'));
  press('Close');
  expect([onSave.mock.calls.length, onClose.mock.calls.length]).toEqual([0, 1]);
});

test('Reset puts everything back, and only Save keeps that', () => {
  const { onSave } = open({ mode: 'pick', pick: ['ice'], size: [2, 2], tilings: ['oct'] });
  press('Reset');
  expect(onSave).not.toHaveBeenCalled();
  expect([isOn('Hexagons'), isOn('Ice')]).toEqual([true, true]);
  press('Save');
  expect(onSave).toHaveBeenCalledWith(start);
});

test('one kind of cells always stays on', () => {
  const { onSave } = open();
  fireEvent.click(tile('Hexagons'));
  expect(tile('Octagons').getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(tile('Octagons'));
  expect(isOn('Octagons')).toBe(true);
  press('Save');
  expect(onSave).toHaveBeenCalledWith({ ...start, tilings: ['oct'] });
});

test('what the difficulty means for the choice is said', () => {
  open({}, 'Every kind of clue');
  expect(screen.getByText('Every kind of clue')).toBeTruthy();
});

test.each<[Partial<EndlessOptions>, string]>([
  [{}, ''],
  [{ pick: ['ice'] }, ''], // waits while Surprise me is on
  [{ size: [2, 2] }, 'Large'],
  [{ size: [2, 2], mode: 'pick', pick: ['ice', 'lasers'] }, 'Large · only Ice, Lasers'],
  [{ off: ['ice'] }, 'Without Ice'],
  [{ off: ['ice', 'doors', 'lasers', 'keys'] }, 'Only Holes, Paint'],
  [{ mode: 'pick', pick: ['ice', 'doors', 'lasers', 'keys', 'holes'] }, 'Only 5 of 6'],
  [{ mode: 'pick' }, 'Plain levels'],
  [{ off: of.features.items.map((x) => x.id) }, 'Plain levels'],
  [{ tilings: ['oct'] }, 'Octagons'],
])('%j in a line: "%s"', (o, line) => {
  expect(summary(of, { ...start, ...o }, start)).toBe(line);
});

test('the whole range of sizes is any size, where the start is less', () => {
  expect(summary(of, start, { ...start, size: [0, 2] })).toBe('Any size');
});
