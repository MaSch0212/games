import { fireEvent, render, screen, cleanup } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { mine } from '../state/mine';
import { EditorPage } from './EditorPage';

function open(path: string) {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/sokoban/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
}
const nameField = () => screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;

test('an own level opens with its name and layout', () => {
  const l = mine.create('Saved one', ['#####', '#@$.#', '#####']);
  open(`/sokoban/editor/${l.id}`);
  expect(nameField().value).toBe('Saved one');
  expect(screen.getByRole('button', { name: /Saved/ })).toBeTruthy();
});

test('a level made in the editor opens again with its content later', async () => {
  vi.stubGlobal('confirm', () => true);
  open('/sokoban/editor');
  fireEvent.input(nameField(), { target: { value: 'Made here' } });
  fireEvent.click(screen.getByRole('button', { name: /Save/ }));
  const id = mine.list().find((l) => l.name === 'Made here')!.id;
  await vi.waitFor(() => expect(location.pathname).toBe(`/sokoban/editor/${id}`));
  expect(nameField().value).toBe('Made here'); // the editor stayed as it was
  cleanup();
  open(`/sokoban/editor/${id}`); // back later, e.g. from the workshop
  expect(nameField().value).toBe('Made here');
});

test('a level made from another one never shows its best solution', async () => {
  const ok = { status: 'ok' as const, par: 1, score: 2, tier: 1, label: 'Easy', mech: [] };
  const fresh = mine.create('Fresh', ['#####', '#@$.#', '#####'], ok);
  open(`/sokoban/editor/${fresh.id}`);
  const solution = () => screen.getByRole('button', { name: /Best solution/ }) as HTMLButtonElement;
  await vi.waitFor(() => expect(solution().disabled).toBe(false));
  cleanup();
  const copy = mine.create('Copy of #3', ['######', '#@$ .#', '######'], { ...ok, par: 2 }, true);
  open(`/sokoban/editor/${copy.id}`);
  await new Promise((r) => setTimeout(r, 50));
  expect(solution().disabled).toBe(true);
  expect(solution().title).toMatch(/made from another one/);
});
