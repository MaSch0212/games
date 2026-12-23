import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, onMount } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { Dialog } from './Dialog';
import { ask, QuestionHost } from './Question';

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const q = (title: string, more = {}) => ask({ title, yes: 'Yes', no: 'No', ...more });

test('a question answers with what was pressed', async () => {
  render(() => <QuestionHost />);
  const a = q('A'); press('Yes'); expect(await a).toBe(true);
  const b = q('B'); press('No'); expect(await b).toBe(false);
  const c = q('C'); fireEvent.keyDown(document.activeElement!, { key: 'Escape' }); expect(await c).toBe(false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('two questions come one after the other', async () => {
  render(() => <QuestionHost />);
  const a = q('A'), b = q('B');
  expect(screen.getAllByRole('alertdialog').map((d) => d.getAttribute('aria-label'))).toEqual(['A']);
  press('Yes');
  expect(screen.getAllByRole('alertdialog').map((d) => d.getAttribute('aria-label'))).toEqual(['B']);
  press('No');
  expect([await a, await b]).toEqual([true, false]);
});

test('only what cannot be undone is red, and the safe answer has the focus', async () => {
  render(() => <QuestionHost />);
  const a = q('A', { danger: true });
  expect(screen.getByRole('button', { name: 'Yes' }).className).toContain('ui-red');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }));
  press('No'); await a;
  const b = q('B');
  expect(screen.getByRole('button', { name: 'Yes' }).className).toContain('ui-gold');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes' }));
  press('Yes'); await b;
});

test('a dialog without onClose stays', () => {
  render(() => <Dialog label="Won" title="Solved!">text</Dialog>);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.getByRole('dialog', { name: 'Won' }).getAttribute('aria-modal')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});

test('a dialog with onClose closes by its cross, Escape and the veil', () => {
  const onClose = vi.fn();
  render(() => <Dialog label="Help" title="Help" onClose={onClose}>text</Dialog>);
  press('Close');
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  fireEvent.click(document.querySelector('.ui-veil')!);
  expect(onClose).toHaveBeenCalledTimes(3);
});

test('with veil={false} a tap beside it does nothing, Escape still closes', () => {
  const onClose = vi.fn();
  render(() => <Dialog label="New" cross={false} veil={false} onClose={onClose}>text</Dialog>);
  fireEvent.click(document.querySelector('.ui-veil')!);
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});

test('what is put into a dialog is made once', () => {
  const made: string[] = [];
  const Part = (props: { name: string }) => { onMount(() => made.push(props.name)); return <i>{props.name}</i>; };
  render(() => <Dialog label="Won" title={<Part name="title" />} picture={<Part name="picture" />} actions={<Part name="actions" />}><Part name="text" /></Dialog>);
  expect(made.sort()).toEqual(['actions', 'picture', 'text', 'title']);
});

test('a class that changes leaves the dialog its own', () => {
  const [cls, setCls] = createSignal('a');
  render(() => <Dialog label="Help" full class={cls()}>text</Dialog>);
  setCls('b');
  expect(screen.getByRole('dialog').className).toBe('ui-dialog ui-dialog-full b');
});

test('a question nobody shows is reported', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  void q('A');
  expect(error).toHaveBeenCalled();
  error.mockRestore();
});
