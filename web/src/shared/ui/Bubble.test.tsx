import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { uiSoundFor } from '../audio';
import { Bubble } from './Bubble';

test('a message is read out, closes by its cross and never takes the focus', () => {
  const onClose = vi.fn(), act = vi.fn();
  render(() => <><button>Tip</button></>);
  screen.getByRole('button', { name: 'Tip' }).focus();
  render(() => <Bubble icon="lightbulb" kind="tip" actions={[{ name: 'Undo', onClick: act }]} onClose={onClose}>Push the box up.</Bubble>);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tip' }));
  expect(screen.getByRole('status').textContent).toContain('Push the box up.');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect([act.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 0]);
  const cross = screen.getByRole('button', { name: 'Close message' });
  expect(uiSoundFor(cross)).toBe('close');
  fireEvent.click(cross);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('one that cannot wait is an alert', () => {
  render(() => <Bubble icon="alert" kind="bad" live="assertive" onClose={() => {}}>Stuck</Bubble>);
  expect(screen.getByRole('alert')).toBeTruthy();
});

test('flow: the icon is part of the text, once', () => {
  render(() => <Bubble flow icon="lightbulb" kind="tip">A longer text.</Bubble>);
  expect(document.querySelectorAll('.ui-bubble-icon')).toHaveLength(1);
  expect(document.querySelector('.ui-bubble-text > .ui-bubble-icon')).toBeTruthy();
});
