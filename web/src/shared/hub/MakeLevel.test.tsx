import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { MakeLevel, type Job } from './MakeLevel';

type Made = { id: string };
/** Work whose end the test decides. */
function works() {
  const ends: ((made: Made | null) => void)[] = [], cancel = vi.fn();
  const make = vi.fn((): Job<Made> => ({ promise: new Promise((done) => { ends.push(done); }), cancel }));
  const onDone = vi.fn(), onOptions = vi.fn(), onClose = vi.fn();
  const view = render(() => <MakeLevel make={make} onDone={onDone} onOptions={onOptions} onClose={onClose} />);
  return { ends, cancel, make, onDone, onOptions, onClose, view };
}
const settled = () => new Promise((r) => setTimeout(r));

test('what was made is handed over, once', async () => {
  const w = works();
  expect(screen.getByRole('dialog', { name: 'Making a level…' })).toBeTruthy();
  w.ends[0]({ id: 'a' });
  await settled();
  expect(w.onDone.mock.calls).toEqual([[{ id: 'a' }]]);
  w.view.unmount();
  expect(w.cancel).not.toHaveBeenCalled();
});

test('Cancel stops the work, and what still comes of it is dropped', async () => {
  const w = works();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect([w.cancel.mock.calls.length, w.onClose.mock.calls.length]).toEqual([1, 1]);
  w.ends[0]({ id: 'a' });
  await settled();
  expect(w.onDone).not.toHaveBeenCalled();
});

test('leaving the page stops the work and reports nothing', async () => {
  const w = works();
  w.view.unmount();
  w.ends[0](null);
  await settled();
  expect([w.cancel.mock.calls.length, w.onDone.mock.calls.length, w.onClose.mock.calls.length]).toEqual([1, 0, 0]);
});

test('when none was found it says so and tries again', async () => {
  const w = works();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  w.ends[0](null);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(screen.getByRole('dialog', { name: 'Making a level…' })).toBeTruthy();
  expect(w.make).toHaveBeenCalledTimes(2);
  w.ends[1]({ id: 'b' });
  await settled();
  expect(w.onDone.mock.calls).toEqual([[{ id: 'b' }]]);
});

test('when none was found it leads to the Options', async () => {
  const w = works();
  expect(screen.queryByRole('button', { name: 'Options' })).toBeNull();
  w.ends[0](null);
  fireEvent.click(await screen.findByRole('button', { name: 'Options' }));
  expect([w.onOptions.mock.calls.length, w.make.mock.calls.length]).toEqual([1, 1]);
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
});

test('work that breaks is a failure like any other', async () => {
  render(() => <MakeLevel make={() => ({ promise: Promise.reject(new Error('no worker')), cancel: () => {} })} onDone={() => {}} onClose={() => {}} />);
  expect(await screen.findByRole('dialog', { name: 'No level found' })).toBeTruthy();
});
