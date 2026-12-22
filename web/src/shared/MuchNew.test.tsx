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
