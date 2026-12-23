import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { offerUpdate, updateLater } from './pwa';
import { UpdateNotice } from './UpdateNotice';

test('appears once a new version is ready, and reloading is the player\'s choice', () => {
  render(() => <UpdateNotice />);
  expect(screen.queryByRole('button', { name: 'Update now' })).toBeNull();
  const apply = vi.fn();
  offerUpdate(apply);
  expect(screen.getByText('Update available')).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
  expect(apply).toHaveBeenCalledTimes(1);
  updateLater(); // put off on the home page
  expect(screen.queryByRole('button', { name: 'Update now' })).toBeNull();
});
