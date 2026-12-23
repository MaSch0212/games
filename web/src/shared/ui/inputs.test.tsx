import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { uiSoundFor } from '../audio';
import { Choice } from './Choice';
import { Slider } from './Slider';
import { TextField } from './TextField';
import { Toggle } from './Toggle';

test('the switch is one group moved through with the arrow keys', () => {
  const [value, setValue] = createSignal<'daily' | 'holidays' | 'rush'>('daily');
  const onChange = vi.fn(setValue);
  render(() => <Choice label="Challenges" value={value()} onChange={onChange}
    options={[{ id: 'daily', name: 'Daily' }, { id: 'holidays', name: 'Holidays' }, { id: 'rush', name: 'Rush' }]} />);
  expect(screen.getByRole('radiogroup', { name: 'Challenges' })).toBeTruthy();
  const radio = (name: string) => screen.getByRole('radio', { name });
  expect(['Daily', 'Holidays', 'Rush'].map((n) => radio(n).tabIndex)).toEqual([0, -1, -1]);
  radio('Daily').focus();
  fireEvent.keyDown(radio('Daily'), { key: 'ArrowRight' });
  expect(onChange).toHaveBeenLastCalledWith('holidays');
  expect(document.activeElement).toBe(radio('Holidays'));
  expect(radio('Holidays').getAttribute('aria-checked')).toBe('true');
  fireEvent.keyDown(radio('Holidays'), { key: 'ArrowLeft' });
  fireEvent.keyDown(radio('Daily'), { key: 'ArrowLeft' });
  expect(value()).toBe('rush');
});

test('a toggle and its sound', () => {
  const onChange = vi.fn();
  render(() => <Toggle label="Music" on onChange={onChange} />);
  const b = screen.getByRole('switch', { name: 'Music' });
  expect(b.getAttribute('aria-checked')).toBe('true');
  expect(uiSoundFor(b)).toBe('toggle');
  fireEvent.click(b);
  expect(onChange).toHaveBeenCalledWith(false);
});

test('a slider tells its value in words', () => {
  const onChange = vi.fn();
  render(() => <Slider label="Music" value={0.5} min={0} max={1} step={0.05} text={(v) => `${Math.round(v * 100)} %`} onChange={onChange} />);
  const s = screen.getByRole('slider', { name: 'Music' });
  expect(s.getAttribute('aria-valuetext')).toBe('50 %');
  fireEvent.input(s, { target: { value: '0.6' } });
  expect(onChange).toHaveBeenCalledWith(0.6);
});

test('a field with a fault says so', () => {
  render(() => <TextField label="Username" value="a" error="Too short" onInput={() => {}} />);
  const f = screen.getByRole('textbox', { name: 'Username' });
  expect(f.getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(f.getAttribute('aria-describedby')!)!.textContent).toBe('Too short');
});

test('Enter and Escape in a field', () => {
  const onEnter = vi.fn(), onEscape = vi.fn(), outside = vi.fn();
  document.addEventListener('keydown', outside);
  render(() => <TextField label="Name" value="a" onInput={() => {}} onEnter={onEnter} onEscape={onEscape} />);
  const f = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.keyDown(f, { key: 'Enter' });
  fireEvent.keyDown(f, { key: 'Escape' });
  document.removeEventListener('keydown', outside);
  expect([onEnter.mock.calls.length, onEscape.mock.calls.length]).toEqual([1, 1]);
  expect(outside.mock.calls.map(([e]) => e.key)).toEqual(['Enter']);
});
