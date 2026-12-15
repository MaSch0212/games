import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { achievements } from './store';
import { AchievementToast } from './Toast';

test('something else earned (a new outfit) is told in the toast, with a link to where it is', () => {
  render(() => (<Router root={(p) => <>{p.children}<AchievementToast /></>}><Route path="*" component={() => null} /></Router>));
  achievements.push({ notice: { icon: 'shirt', kicker: 'New in your wardrobe', title: 'Santa hat', text: 'Wear it any day.', href: '/settings' } });
  const toast = screen.getByRole('status');
  expect(toast.textContent).toContain('New in your wardrobe');
  expect(toast.textContent).toContain('Santa hat');
  expect(screen.getByRole('link', { name: 'Show' }).getAttribute('href')).toBe('/settings');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('status')).toBeNull();
});
