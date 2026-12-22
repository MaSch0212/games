import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { MuchNew } from './MuchNew';

test('the question before a level with much that is new: to the campaign (the recommendation) or on', () => {
  const leave = vi.fn(), stay = vi.fn();
  render(() => <MuchNew much={{ what: '4 features', leave }} onStay={stay} />);
  expect(screen.getByRole('dialog', { name: 'Much is new here' })).toBeTruthy();
  expect(screen.getByText('This level uses 4 features you have not met yet.')).toBeTruthy();
  const [campaign, on] = screen.getAllByRole('button');
  expect([campaign.textContent, campaign.className, on.textContent]).toEqual(['To the campaign', 'primary', 'Play anyway']);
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
