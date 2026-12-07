import { render, screen, fireEvent } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { createFilters } from '../hub/Filters';
import { LabTab } from './LabTab';

const lab = {
  sets: [{
    key: 'candidates', title: 'Candidate levels', columns: [{ id: 'c1', label: 'Batch 1' }],
    levels: [{ id: 'c1-1', model: 'c1', n: 1, name: 'Swap Seats', idea: 'A secret idea', rows: ['###', '#@#', '###'], par: 3, pushes: 1, boxes: 1, score: 1, tier: 1, label: 'Easy', mech: [] }],
  }],
};
const stub = (ok: boolean) => vi.stubGlobal('fetch', vi.fn(async (url: string) =>
  new Response(JSON.stringify(String(url).includes('ratings') ? {} : lab), { status: ok ? 200 : 500, statusText: 'Broken' })));
const open = () => render(() => (<Router><Route path="*" component={() => <LabTab filters={createFilters()} />} /></Router>));

test('details only appear on focus of the info button and Escape removes them', async () => {
  stub(true);
  open();
  const tile = await screen.findByRole('link', { name: /Swap Seats/ });
  expect(tile.getAttribute('href')).toBe('/sokoban/lab/c1-1');
  expect(screen.queryByText('A secret idea')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Details for level 1' }));
  expect(screen.getByText('A secret idea')).toBeTruthy();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByText('A secret idea')).toBeNull();
});

test('a failing download shows the load error', async () => {
  stub(false);
  open();
  expect(await screen.findByText(/Broken/)).toBeTruthy();
});
