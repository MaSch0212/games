import { afterEach, expect, test, vi } from 'vitest';
import { fetchGames, gameTitle, loadGames, searchGames } from './games';

afterEach(() => vi.unstubAllGlobals());
const answer = (f: () => Response | Promise<Response>) => vi.stubGlobal('fetch', vi.fn(async () => f()));
const LIST = [{ id: 'crates', title: 'Crates', path: '/crates' }];

test('the list as it is', async () => {
  answer(() => Response.json(LIST));
  expect(await fetchGames()).toEqual(LIST);
  expect(await loadGames()).toEqual(LIST);
  expect(fetch).toHaveBeenCalledWith('/games.json');
});

test.each([
  ['offline', () => Promise.reject(new TypeError('offline'))],
  ['an error of the server', () => Response.json(LIST, { status: 500 })],
  ['something that is no list', () => Response.json({ error: 'no' })],
  ['a page in place of the list', () => new Response('<!doctype html>')],
])('%s: Home hears of it, the other pages get no games', async (_, f) => {
  answer(f);
  await expect(fetchGames()).rejects.toThrow();
  expect(await loadGames()).toEqual([]);
});

test('a title in the language shown, else the one there is', () => {
  expect(gameTitle({ title: 'Crates', i18n: { en: { title: 'Boxes' } } })).toBe('Boxes');
  expect(gameTitle({ title: 'Crates', i18n: { de: { title: 'Kisten' } } })).toBe('Crates');
  expect(gameTitle({ title: 'Crates' })).toBe('Crates');
});

test('the search goes by the name, anywhere in it, without regard to case and accents', () => {
  const list = ['Hive', 'Archive', 'Café Rush', 'Über Land'].map((name) => ({ name }));
  const found = (text: string) => searchGames(list, text).map((g) => g.name);
  expect(found('HIV')).toEqual(['Hive', 'Archive']);
  expect(found(' cafe ')).toEqual(['Café Rush']);
  expect(found('üb')).toEqual(['Über Land']);
  expect(found('ub')).toEqual(['Über Land']);
  expect(found('')).toHaveLength(4);
  expect(found('zz')).toEqual([]);
});
