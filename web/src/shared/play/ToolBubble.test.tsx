import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { ArrowPad } from './ArrowPad';
import { placeBubble, ToolBubble } from './ToolBubble';

const rect = (left: number, top: number, width = 66, height = 58) => ({ left, top, width, height, right: left + width, bottom: top + height });
const win = { width: 390, height: 844 }, size = { width: 336, height: 110 };

test('a message stands over a tool at the bottom, points to it and stays inside the window', () => {
  const at = placeBubble(rect(236, 746), size, win, false);
  expect([at.point, at.left, at.top]).toEqual(['down', 42, 746 - 14 - 110]);
  expect(at.at).toBe(236 + 33 - 42);
});

test('below what stands at the top, and beside a tool in a side column', () => {
  expect(placeBubble(rect(900, 18, 124, 52), size, { width: 1440, height: 900 }, false)).toMatchObject({ point: 'up', top: 84, left: 794, at: 168 });
  const side = { width: 844, height: 390 };
  expect(placeBubble(rect(766, 235), size, side, true)).toMatchObject({ point: 'right', left: 766 - 14 - 336, top: 209, at: 55 });
  expect(placeBubble(rect(12, 320), size, side, true)).toMatchObject({ point: 'left', left: 92, top: 390 - 12 - 110, at: 81 }); // the left hand; not below the window
});

test('two things to do in a message', async () => {
  const restart = vi.fn(), undo = vi.fn(), tool = document.createElement('button');
  render(() => <ToolBubble anchor={tool} kind="bad" icon="alert" live="assertive" onClose={() => {}} actions={[{ name: 'Restart', onClick: restart }, { name: 'Undo to safe point', kind: 'gold', onClick: undo }]}>Stuck</ToolBubble>);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo to safe point' }));
  expect([restart.mock.calls.length, undo.mock.calls.length, screen.getByRole('alert').textContent]).toEqual([0, 1, expect.stringContaining('Stuck')]);
});

test('an arrow button steps at once and walks on while it is held', () => {
  vi.useFakeTimers();
  const steps: string[] = [];
  const r = render(() => <ArrowPad onStep={(d) => steps.push(d)} />);
  const up = screen.getByRole('button', { name: 'Up' });
  fireEvent.pointerDown(up, { isPrimary: true });
  expect(steps).toEqual(['up']);
  vi.advanceTimersByTime(300 + 130 * 2 + 10);
  expect(steps).toHaveLength(3);
  fireEvent.pointerUp(up);
  vi.advanceTimersByTime(1000);
  expect(steps).toHaveLength(3);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Left' }), { isPrimary: true });
  r.unmount(); // the buttons are turned off while one is held
  vi.advanceTimersByTime(1000);
  expect(steps).toHaveLength(4);
  vi.useRealTimers();
});
