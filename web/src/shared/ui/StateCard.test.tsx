import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { OfflineLine, StateCard } from './StateCard';

test('a failure is read out at once, an empty list is not', () => {
  render(() => <><StateCard mood="shocked" failed title="This level didn’t load" /><StateCard mood="looking" title="Nothing here yet" /></>);
  expect(screen.getByRole('alert').textContent).toContain('This level didn’t load');
  expect(screen.getByRole('status').textContent).toContain('Nothing here yet');
  expect(screen.queryByRole('button')).toBeNull();
});

test('large only where it stands alone', () => {
  render(() => <><StateCard mood="shocked" failed large title="A" /><StateCard mood="looking" title="B" /></>);
  const width = (role: string) => parseInt(screen.getByRole(role).querySelector<HTMLElement>('.ui-pim')!.style.width);
  expect(width('alert')).toBeGreaterThan(width('status'));
  expect(document.querySelectorAll('.ui-state-large')).toHaveLength(1);
});

test('one button that helps', async () => {
  const again = vi.fn();
  render(() => <Router><Route path="*" component={() => <><StateCard mood="shocked" title="A" action={{ name: 'Try again', onClick: again }} /><StateCard mood="happy" title="B" action={{ name: 'Editor', href: '/crates/editor' }} /></>} /></Router>);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(again).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: 'Editor' }).getAttribute('href')).toBe('/crates/editor');
});

test('the line offers another try', () => {
  const retry = vi.fn();
  render(() => <OfflineLine text="Today’s levels wait for it." onRetry={retry} />);
  expect(screen.getByRole('status').textContent).toContain('No connection');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledTimes(1);
});
