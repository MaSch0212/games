import { expect, test, vi } from 'vitest';
import { chosenLang, createI18n, setLang } from './i18n';

test('german falls back to english, then to the key', () => {
  localStorage.setItem('games.lang', 'de');
  const { t } = createI18n({ en: { a: 'A {n}', b: 'B' }, de: { b: 'Be' } });
  expect([t('b'), t('a', { n: 2 }), t('zz')]).toEqual(['Be', 'A 2', 'zz']);
});

test('a chosen language is kept until the device language is chosen again, and drops ?lang=', () => {
  const reload = vi.fn();
  window.history.replaceState({ back: { href: '/sokoban', label: 'Sokoban' }, _depth: 1 }, '', '/settings?lang=en&x=1');
  setLang('de', reload);
  expect([chosenLang(), reload.mock.calls[0][0]]).toEqual(['de', 'http://localhost:3000/settings?x=1']);
  expect(history.state).toEqual({ back: undefined, _depth: 1 }); // its name was in the old language
  setLang(null, reload);
  expect(chosenLang()).toBeNull();
  setLang('fr', reload); // not offered: the device's
  expect(chosenLang()).toBeNull();
});
