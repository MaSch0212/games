import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, expect, test, vi } from 'vitest';
import { mine } from '../state/mine';
import { EditorPage } from './EditorPage';

const COMB = { w: 3, h: 2, rows: ['eEh', '.e.'], marks: ['nn.', '.n.'], lines: [] as [number, number, string, string][] };

function open(path: string) {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/hive/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
}
const nameField = () => screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
const button = (name: RegExp | string) => screen.getByRole('button', { name }) as HTMLButtonElement;

afterEach(() => { localStorage.setItem('games.hive.editorTips', 'seen'); });

test('an own level opens with its name, unchanged (nothing to save), and without size steppers', () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  const l = mine.create('Saved comb', COMB);
  open(`/hive/editor/${l.id}`);
  expect(nameField().value).toBe('Saved comb');
  expect(button('Saved').disabled).toBe(true);
  expect(screen.queryByText('Width')).toBeNull();
  expect(screen.queryByText('Height')).toBeNull();
});

test('a new level starts blank: nothing to share or play', async () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  open('/hive/editor');
  expect(button(/Play/).disabled).toBe(true);
  await vi.waitFor(() => expect(screen.getByText('Draw some cells.')).toBeTruthy());
});

test('Clear asks with a second press, then empties the board; Undo brings it back', async () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  const l = mine.create('To clear', COMB);
  open(`/hive/editor/${l.id}`);
  fireEvent.click(button('Clear'));
  expect(screen.queryByText('Draw some cells.')).toBeNull();
  fireEvent.click(button('Sure?'));
  await vi.waitFor(() => expect(screen.getByText('Draw some cells.')).toBeTruthy());
  expect(button(/Save/).disabled).toBe(false);
  fireEvent.click(button('Undo'));
  await vi.waitFor(() => expect(screen.queryByText('Draw some cells.')).toBeNull());
  expect(button('Saved').disabled).toBe(true); // back as it was saved
});

test('the tips open by themselves the first time and again from Help', () => {
  localStorage.removeItem('games.hive.editorTips');
  open('/hive/editor');
  expect(screen.getByRole('heading', { name: 'How the editor works' })).toBeTruthy();
  fireEvent.click(button('Close'));
  expect(screen.queryByRole('heading', { name: 'How the editor works' })).toBeNull();
  cleanup();
  open('/hive/editor');
  expect(screen.queryByRole('heading', { name: 'How the editor works' })).toBeNull();
  fireEvent.click(button('Show the controls'));
  expect(screen.getByRole('heading', { name: 'How the editor works' })).toBeTruthy();
});

test('a new level offers hexagons, octagons or blocks (hexagons first); blocks bring the block tool', () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  open('/hive/editor');
  const choice = (name: string) => screen.getByRole('radio', { name }) as HTMLButtonElement;
  // its own group, apart from the cell tools
  expect(screen.getByRole('radiogroup', { name: 'Cell shape' })).toBeTruthy();
  expect(choice('Hexagons').getAttribute('aria-checked')).toBe('true');
  expect(choice('Octagons').getAttribute('aria-checked')).toBe('false');
  expect(choice('Blocks').getAttribute('data-sfx')).toBe('toggle');
  expect(screen.queryByRole('radio', { name: /Join into a block/ })).toBeNull();
  fireEvent.click(choice('Blocks'));
  expect(choice('Blocks').getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('radio', { name: /Join into a block/ })).toBeTruthy();
});

test('a saved level has no tiling choice: its cells are what they are', () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  const l = mine.create('Octagons', { w: 3, h: 3, tiling: 'oct', rows: ['e.e', '.e.', 'e.e'], marks: ['n.n', '.n.', 'n.n'], lines: [] });
  open(`/hive/editor/${l.id}`);
  expect(screen.queryByRole('radio', { name: 'Hexagons' })).toBeNull();
});

test('leaving blocks puts the block tool down: honey is chosen again', () => {
  localStorage.setItem('games.hive.editorTips', 'seen');
  open('/hive/editor');
  fireEvent.click(screen.getByRole('radio', { name: 'Blocks' }));
  fireEvent.click(screen.getByRole('radio', { name: /Join into a block/ }));
  fireEvent.click(screen.getByRole('radio', { name: 'Hexagons' }));
  expect(screen.getByRole('radio', { name: 'Honey' }).getAttribute('aria-checked')).toBe('true');
});
