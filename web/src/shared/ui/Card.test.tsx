import { Route, Router } from '@solidjs/router';
import { render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { Card } from './Card';

test('a card is a named section, or a link as a whole', async () => {
  render(() => <Router><Route path="*" component={() => <><Card label="Today">a</Card><Card href="/hive" label="Hive" lit edge={<i data-edge />}>b</Card></>} /></Router>);
  expect(await screen.findByRole('region', { name: 'Today' })).toBeTruthy();
  const a = screen.getByRole('link', { name: 'Hive' });
  expect(a.getAttribute('href')).toBe('/hive');
  expect(a.querySelector('[data-edge]')).toBeTruthy();
});
