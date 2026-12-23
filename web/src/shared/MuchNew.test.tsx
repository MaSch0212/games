import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { MuchNew } from './MuchNew';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs

test('the question before a level with much that is new: to the campaign (the recommendation) or on', () => {
  const leave = vi.fn(), stay = vi.fn();
  render(() => <MuchNew much={{ what: '4 features', leave }} onStay={stay} />);
  expect(screen.getByRole('dialog', { name: 'Much is new here' })).toBeTruthy();
  expect(screen.getByText('This level uses 4 features you have not met yet.')).toBeTruthy();
  const [on, campaign] = screen.getAllByRole('button');
  expect([on.textContent, campaign.textContent]).toEqual(['Play anyway', 'To the campaign']);
  expect(campaign.className).toContain('ui-gold');
  expect(document.activeElement).toBe(campaign);
  fireEvent.click(document.querySelector('.ui-veil')!); // a tap beside it answers nothing
  fireEvent.click(campaign);
  fireEvent.click(on);
  expect([leave.mock.calls.length, stay.mock.calls.length]).toEqual([1, 1]);
});

test('Escape plays on, wherever the focus is, and never reaches the game (which would mark the cards as seen)', () => {
  const leave = vi.fn(), stay = vi.fn(), game = vi.fn();
  window.addEventListener('keydown', game);
  const view = render(() => <MuchNew much={{ what: '4 features', leave }} onStay={stay} />);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect([leave.mock.calls.length, stay.mock.calls.length, game.mock.calls.length]).toEqual([0, 1, 0]);
  view.unmount();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect([stay.mock.calls.length, game.mock.calls.length]).toEqual([1, 1]);
  window.removeEventListener('keydown', game);
});
