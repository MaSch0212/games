import { A, Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test } from 'vitest';
import { forgetWon, leaveWonLevel, noteWon, WatchWon } from './won-level';

const at = (path: string, state: unknown = null) => window.history.replaceState(state, '', path);
const here = () => location.pathname + location.search + location.hash;
beforeEach(() => { localStorage.clear(); at('/'); });

test('the app opened again on the level just won goes on to the next, once, and keeps its way back', () => {
  at('/hive/level/5?filter=stars', { back: { href: '/', label: 'Games' } });
  noteWon('/hive/level/6?filter=stars');
  leaveWonLevel();
  expect(here()).toBe('/hive/level/6?filter=stars');
  expect(history.state).toEqual({ back: { href: '/', label: 'Games' } });
  at('/hive/level/5');
  leaveWonLevel();
  expect(here()).toBe('/hive/level/5');
});

test('opened anywhere else, or on a level played again since, it stays there', () => {
  at('/hive/level/5');
  noteWon('/hive/level/6');
  at('/crates/level/5');
  leaveWonLevel();
  expect(here()).toBe('/crates/level/5');
  noteWon('/crates/level/6');
  forgetWon();
  leaveWonLevel();
  expect(here()).toBe('/crates/level/5');
});

test('what is stored but makes no sense, or leads out of the app, is ignored', () => {
  at('/hive/level/5');
  for (const bad of ['{', '5', '["/hive/level/5"]', '["/hive/level/5","//elsewhere.example"]', '["/hive/level/5","https://elsewhere.example"]']) {
    localStorage.setItem('games.won', bad);
    leaveWonLevel();
    expect(here(), bad).toBe('/hive/level/5');
  }
});

test('a won level left for another page and opened again from there is a level like any other', async () => {
  at('/won');
  render(() => (
    <Router root={(p) => <><WatchWon />{p.children}</>}>
      <Route path="/won" component={() => <A href="/list">list</A>} />
      <Route path="/list" component={() => <A href="/won">level</A>} />
    </Router>
  ));
  noteWon('/next');
  fireEvent.click(await screen.findByRole('link', { name: 'list' }));
  fireEvent.click(await screen.findByRole('link', { name: 'level' }));
  await screen.findByRole('link', { name: 'list' });
  leaveWonLevel();
  expect(here()).toBe('/won');
});
