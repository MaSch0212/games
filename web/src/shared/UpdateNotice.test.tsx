import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { offerUpdate } from './pwa';
import { UpdateNotice } from './UpdateNotice';

test('appears once a new version is ready, and reloading is the player\'s choice', () => {
  render(() => <UpdateNotice />);
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  const apply = vi.fn();
  offerUpdate(apply);
  expect(screen.getByText('A new version is ready.')).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(apply).toHaveBeenCalledTimes(1);
});
