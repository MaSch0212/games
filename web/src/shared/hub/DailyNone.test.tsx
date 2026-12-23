import { render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';
import { HubPage } from '../../hive/hub/HubPage';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); })));

test('no connection and nothing kept on the device: one card says so, with a way to try again', async () => {
  window.history.replaceState(null, '', '/hive#daily');
  render(() => (<Router><Route path="/hive" component={HubPage} /></Router>));
  expect(await screen.findByText('The challenges will be here as soon as you’re back online. The Levels tab works without one.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  expect(document.querySelector('.ui-players')).toBeNull();
});
