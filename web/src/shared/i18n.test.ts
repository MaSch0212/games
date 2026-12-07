import { expect, test } from 'vitest';
import { createI18n } from './i18n';

test('german falls back to english, then to the key', () => {
  localStorage.setItem('games.lang', 'de');
  const { t } = createI18n({ en: { a: 'A {n}', b: 'B' }, de: { b: 'Be' } });
  expect([t('b'), t('a', { n: 2 }), t('zz')]).toEqual(['Be', 'A 2', 'zz']);
});
