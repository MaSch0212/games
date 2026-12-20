import { expect, test } from 'vitest';
import { moveRenamedStorage } from './renamed';

test("the data saved under Crates' former name moves to the new one", () => {
  localStorage.clear();
  localStorage.setItem('games.sokoban.v2', '{"best":{"a":3}}');
  localStorage.setItem('games.sokoban.prefs', '{"leftHanded":true}');
  localStorage.setItem('games.crates.prefs', '{"leftHanded":false}'); // already there: kept
  localStorage.setItem('games.bubbles.v2', '{"x":"sokoban.y"}');
  localStorage.setItem('games.achievements.v1', '{"earned":{"sokoban.undo":[1],"global.x":[1]},"counters":{"sokoban.undo":{"d":4}}}');
  moveRenamedStorage();
  expect(localStorage.getItem('games.crates.v2')).toBe('{"best":{"a":3}}');
  expect(localStorage.getItem('games.crates.prefs')).toBe('{"leftHanded":false}');
  expect(localStorage.getItem('games.sokoban.v2')).toBeNull();
  expect(localStorage.getItem('games.sokoban.prefs')).toBeNull();
  expect(localStorage.getItem('games.bubbles.v2')).toBe('{"x":"sokoban.y"}'); // other games untouched
  expect(localStorage.getItem('games.achievements.v1')).toBe('{"earned":{"crates.undo":[1],"global.x":[1]},"counters":{"crates.undo":{"d":4}}}');
  moveRenamedStorage(); // a second run changes nothing
  expect(localStorage.getItem('games.crates.v2')).toBe('{"best":{"a":3}}');
});
