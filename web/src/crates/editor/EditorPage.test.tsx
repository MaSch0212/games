import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { check } from '../state/checker';
import { mine } from '../state/mine';
import { EditorPage, problemText } from './EditorPage';

const was = [innerWidth, innerHeight];
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('games.crates.editorTips', '1'); // not the first visit
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
  watchLayout();
  window.dispatchEvent(new Event('resize'));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); });

function open(path: string) {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/crates/editor/:id?" component={EditorPage} /><Route path="*" component={() => null} /></Router>);
}
const nameField = () => screen.findByRole('textbox', { name: 'Name of the level' }) as Promise<HTMLInputElement>;
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const room = () => screen.getByRole('img', { name: /^The room of the level/ }).getAttribute('aria-label');
const OK = { status: 'ok' as const, par: 1, score: 2, tier: 1, label: 'Easy', mech: [] };

test('an own level opens with its name and layout', async () => {
  const l = mine.create('Saved one', ['#####', '#@$.#', '#####']);
  open(`/crates/editor/${l.id}`);
  expect((await nameField()).value).toBe('Saved one');
  expect(room()).toBe('The room of the level, 5 by 3');
  expect(button(/^Save/).disabled).toBe(true);
});

test('a level from before the room grew by itself opens as it was saved', async () => {
  const l = mine.create('Old', ['  @', ' $.', '#']);
  open(`/crates/editor/${l.id}`);
  await nameField();
  expect(room()).toBe('The room of the level, 3 by 3');
  expect(mine.find(l.id)!.rows).toEqual(['  @', ' $.', '#']);
});

test('a level made in the editor opens again with its content later', async () => {
  open('/crates/editor');
  fireEvent.input(await nameField(), { target: { value: 'Made here' } });
  fireEvent.click(button(/^Save/));
  const id = mine.list().find((l) => l.name === 'Made here')!.id;
  await vi.waitFor(() => expect(location.pathname).toBe(`/crates/editor/${id}`));
  expect((await nameField()).value).toBe('Made here'); // the editor stayed as it was
  cleanup();
  open(`/crates/editor/${id}`); // back later, e.g. from the workshop
  expect((await nameField()).value).toBe('Made here');
});

test('Play stores a check that was known before the level was opened, and a level that is stored whole stays as it is', async () => {
  const rows = ['######', '#@ $.#', '######'], l = mine.create('Unchecked', rows);
  await check(rows);
  expect(mine.find(l.id)!.check).toBeUndefined();
  open(`/crates/editor/${l.id}`);
  await nameField();
  fireEvent.click(button(/^Play/));
  await vi.waitFor(() => expect(location.pathname).toBe(`/crates/mine/${l.id}`));
  const kept = mine.find(l.id)!;
  expect(kept.check).toMatchObject({ status: 'ok', par: 2 });
  expect([mine.update(l.id, 'Unchecked', rows), mine.find(l.id)]).toEqual([true, kept]);
});

test('a level made from another one never shows its best solution', async () => {
  const copy = mine.create('Copy of #3', ['######', '#@$ .#', '######'], { ...OK, par: 2 }, true);
  open(`/crates/editor/${copy.id}`);
  await nameField();
  fireEvent.click(button(/^More/));
  const solution = () => screen.getByRole('menuitem', { name: 'Solution' }) as HTMLButtonElement;
  await vi.waitFor(() => expect(solution().disabled).toBe(false));
  fireEvent.click(solution());
  expect(await screen.findByText(/made from another one/)).toBeTruthy();
  expect(screen.queryByRole('slider')).toBeNull();
});

test('the engine\'s complaints in words, one and many told apart', () => {
  expect(problemText('no player')).toBe('Place Pim.');
  expect(problemText('2 targets but 1 boxes')).toBe('More targets than boxes: 2 targets, 1 box.');
  expect(problemText('colour 1: 1 targets but 0 boxes')).toBe('More red targets than red boxes: 1 target, 0 boxes.');
  expect(problemText('something else')).toBe('something else');
});
