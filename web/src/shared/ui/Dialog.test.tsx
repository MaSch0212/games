import { fireEvent, render, screen } from '@solidjs/testing-library';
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
