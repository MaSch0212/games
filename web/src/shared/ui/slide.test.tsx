import { cleanup, render } from '@solidjs/testing-library';
import { createSignal, For } from 'solid-js';
import { afterEach, expect, test, vi } from 'vitest';
import * as motion from '../motion';
import { slides } from './slide';

const animate = vi.fn();
afterEach(() => { cleanup(); animate.mockClear(); Reflect.deleteProperty(Element.prototype, 'animate'); });

/** Three buttons, 100 px each side by side, made anew with every choice, as a page's tabs are. */
function Three(props: { value: string; row?: string }) {
  let box!: HTMLDivElement;
  const all = () => { void props.value; return ['a', 'b', 'c'].map((id) => ({ id })); };
  slides(() => box, () => props.value, '[aria-pressed="true"]', () => props.row);
  return (
    <div ref={box}><For each={all()}>{(x, i) => (
      <button aria-pressed={props.value === x.id ? 'true' : 'false'} ref={(el) => { el.getBoundingClientRect = () => new DOMRect(i() * 100, 0, 100 + i() * 10, 40); }}>{x.id}</button>
    )}</For></div>
  );
}
function show() {
  Element.prototype.animate = animate;
  const [value, setValue] = createSignal('a');
  render(() => <Three value={value()} />);
  return setValue;
}
const pills = () => animate.mock.calls.filter((c) => c[1].pseudoElement === '::before').map((c) => c[0]);

test('it slides from the last choice to the new one, in place and size', () => {
  const set = show();
  expect(animate).not.toHaveBeenCalled(); // nothing moves when it appears
  set('c');
  expect(pills()).toEqual([[{ transform: 'translate(-200px, 0px)', width: '100px', height: '40px' }, { transform: 'none', width: '120px', height: '40px' }]]);
  set('b');
  expect(pills()[1][0]).toEqual({ transform: 'translate(100px, 0px)', width: '120px', height: '40px' });
});

test('a row that became another one does not slide', () => {
  Element.prototype.animate = animate;
  const [now, setNow] = createSignal({ value: 'a', row: 'daily' });
  render(() => <Three value={now().value} row={now().row} />);
  setNow({ value: 'b', row: 'own levels' });
  expect(animate).not.toHaveBeenCalled();
  setNow({ value: 'a', row: 'own levels' });
  expect(pills()).toHaveLength(1);
});

test('with reduced motion it is simply there', () => {
  vi.spyOn(motion, 'calm').mockReturnValue(true);
  show()('b');
  expect(animate).not.toHaveBeenCalled();
});
