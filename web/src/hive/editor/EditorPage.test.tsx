import { cleanup, fireEvent, render, screen, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { mine } from '../state/mine';
import { EditorPage } from './EditorPage';

vi.mock('../../shared/account', async (orig) => ({ ...(await orig<object>()), signInEnabled: () => true }));

const COMB = { w: 3, h: 2, rows: ['eEh', '.e.'], marks: ['nn.', '.n.'], lines: [] as [number, number, string, string][] };

// a desktop: every tool and every control but More's is on the page
const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
  localStorage.setItem('games.hive.editorTips', '1');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

async function open(path: string) {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/hive/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
  await screen.findByRole('img', { name: 'The comb' });
}
const button = (name: RegExp | string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const tool = (group: string, name: string) => within(screen.getByRole('radiogroup', { name: group })).queryByRole('radio', { name }) as HTMLButtonElement | null;
const fromMore = (name: RegExp) => { fireEvent.click(button(/^More/)); fireEvent.click(within(screen.getByRole('dialog', { name: 'More' })).getByRole('menuitem', { name })); };

test('an own level opens with its name and nothing to save, and has no cell shape to choose', async () => {
  await open(`/hive/editor/${mine.create('Saved comb', COMB).id}`);
  expect(screen.getByText('Saved comb')).toBeTruthy();
  expect(button(/^Save/).disabled).toBe(true);
  expect(screen.queryByRole('radiogroup', { name: 'Cell shape' })).toBeNull();
});

test('a new level starts blank: nothing to share or play', async () => {
  await open('/hive/editor');
  expect(button(/^Play/).disabled).toBe(true);
  expect(button(/^Share/).disabled).toBe(true);
  await vi.waitFor(() => expect(screen.getByText('Draw some cells')).toBeTruthy());
});

test('Clear empties the board, and Undo brings it back as it was saved', async () => {
  await open(`/hive/editor/${mine.create('To clear', COMB).id}`);
  fromMore(/^Clear/);
  await vi.waitFor(() => expect(screen.getByText('Draw some cells')).toBeTruthy());
  expect(button(/^Save/).disabled).toBe(false);
  fireEvent.click(button(/^Undo/));
  await vi.waitFor(() => expect(screen.queryByText('Draw some cells')).toBeNull());
  expect(button(/^Save/).disabled).toBe(true);
});

test('the empty board offers hexagons, octagons or blocks; only blocks have the tool that joins, and leaving them puts it down', async () => {
  await open('/hive/editor');
  const shape = (name: string) => screen.getByRole('radio', { name });
  expect(shape('Hexagons').getAttribute('aria-checked')).toBe('true');
  expect(tool('Cells', 'Join')).toBeNull();
  fireEvent.click(shape('Blocks'));
  expect(shape('Blocks').getAttribute('aria-checked')).toBe('true');
  fireEvent.click(tool('Cells', 'Join')!);
  expect(tool('Cells', 'Join')!.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(shape('Hexagons'));
  expect(tool('Cells', 'Join')).toBeNull();
  expect(tool('Cells', 'Honey')!.getAttribute('aria-checked')).toBe('true');
});

test('a line clue tool says where it goes, until that is closed once', async () => {
  localStorage.removeItem('games.hive.lineHint');
  await open(`/hive/editor/${mine.create('Lines', COMB).id}`);
  expect(screen.queryByText(/Click a dot/)).toBeNull();
  fireEvent.click(tool('Line clues', 'Together')!);
  expect(screen.getByText(/Click a dot/)).toBeTruthy();
});

test('Generate needs a comb of some cells: a smaller one is told so', async () => {
  await open(`/hive/editor/${mine.create('Small', COMB).id}`);
  fromMore(/^Generate/);
  expect(await screen.findByText(/Draw at least 7 cells first/)).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: /Generate/ })).toBeNull();
});

test('how it works opens by itself the first time only', async () => {
  localStorage.removeItem('games.hive.editorTips');
  await open('/hive/editor');
  expect(await screen.findByText('How the editor works')).toBeTruthy();
  fireEvent.click(button('Close'));
  cleanup();
  await open('/hive/editor');
  expect(screen.queryByText('How the editor works')).toBeNull();
});
