import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { attachInput, createStroke, type InputHandlers } from './input';
import { createSession } from './session';

// the cat sleeps on the first box, cells are 100 px wide
const def = { id: 'cat', rows: ['123'], parts: [], covers: ['n0011:>>'], lanes: ['111', '222', '333'], room: 9, par: 1, tier: 1, label: 'Easy', features: ['cat'] };
let stage: HTMLElement, calls: string[], input: ReturnType<typeof attachInput>;
const at = (type: string, x: number, y = 50, id = 1) => { const e = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true }); Object.assign(e, { pointerId: id, pointerType: 'mouse' }); stage.dispatchEvent(e); };
beforeEach(() => {
  stage = document.createElement('div');
  calls = [];
  const on = (x: number, y: number) => x >= 0 && x < 100 && y >= 0 && y < 100;
  const renderer = { setCursor() {}, cellAt: (x: number, y: number) => (y < 100 ? Math.floor(x / 100) : -1), onTrays: (_: number, y: number) => y > 200, onCat: (x: number, y: number) => (on(x, y) ? [x / 100, y / 100] : null) };
  input = attachInput(stage, {
    session: createSession(def as never), renderer: () => renderer as never, free: () => true, open: (b) => calls.push(`open ${b}`), refuse: () => calls.push('refuse'),
    hiss: () => calls.push('hiss'), pet: (first) => calls.push(first ? 'pet' : 'more'), trays: () => calls.push('trays'), chose: vi.fn(), key: () => false,
  } satisfies InputHandlers);
});
afterEach(() => input.release());

test('a tap on the cat makes it hiss, and opens nothing', () => {
  at('pointerdown', 50); at('pointermove', 53); at('pointerup', 53);
  expect(calls).toEqual(['hiss']);
  at('pointerdown', 150);
  expect(calls).toEqual(['hiss', 'open 1']);
});

test('a tap on the lanes shows the trays to come, one between board and lanes does nothing', () => {
  at('pointerdown', 150, 150); at('pointerdown', 150, 250);
  expect(calls).toEqual(['trays']);
});

test('drawn over with the button held it is stroked, once however long it goes on; no hiss after it', () => {
  at('pointermove', 20); at('pointermove', 80); // the mouse passes by
  expect(calls).toEqual([]);
  at('pointerdown', 20); at('pointermove', 50); at('pointermove', 80); at('pointermove', 40); at('pointerup', 40);
  expect(calls).toEqual(['pet', 'more']);
  at('pointerdown', 20); at('pointermove', 80); at('pointercancel', 80);
  expect(calls).toEqual(['pet', 'more', 'pet']);
});

test('the way beside the cat does not count, and a little more than a tap is neither', () => {
  const s = createStroke([0.9, 0.5]);
  expect([s.move(null), s.move([0.1, 0.5]), s.move([0.4, 0.5]), s.tapped()]).toEqual([false, false, false, false]);
  expect(s.move([0.7, 0.5])).toBe(true);
});
