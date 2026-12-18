import { beforeEach, expect, test } from 'vitest';
import { betaGameFor, betaSeen, markBetaSeen } from './BetaNotice';

const games = [{ id: 'sokoban', path: '/sokoban' }, { id: 'bubbles', path: '/bubbles', beta: true }];

beforeEach(() => localStorage.clear());

test('finds the beta game of a page: its hub and the pages below it, not other games', () => {
  expect(betaGameFor(games, '/bubbles')?.id).toBe('bubbles');
  expect(betaGameFor(games, '/bubbles/level/12')?.id).toBe('bubbles');
  expect(betaGameFor(games, '/sokoban/level/3')).toBeNull();
  expect(betaGameFor(games, '/bubblesque')).toBeNull();
  expect(betaGameFor(games, '/')).toBeNull();
});

test('remembers once per game that the notice was seen', () => {
  expect(betaSeen()).toEqual([]);
  markBetaSeen('bubbles');
  markBetaSeen('bubbles');
  expect(betaSeen()).toEqual(['bubbles']);
});
