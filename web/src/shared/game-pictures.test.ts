import { afterEach, expect, test, vi } from 'vitest';
import { keepGamePictures } from './game-pictures';
import { setTheme } from './theme';

afterEach(() => { vi.unstubAllGlobals(); setTheme(null); });

test('the icons and the covers of the theme shown are loaded, each once; the other covers when the theme changes', async () => {
  const asked: string[] = [];
  vi.stubGlobal('Image', class { set src(s: string) { asked.push(s); } });
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([
    { id: 'a', title: 'A', path: '/a', picture: '/a.svg', cover: '/a.webp', coverLight: '/a-light.webp' },
    { id: 'b', title: 'B', path: '/b', cover: '/b.webp' }, // no icon, one cover for both themes
    { id: 'c', title: 'C', path: '/c' },
  ])));
  setTheme('dark');
  await keepGamePictures();
  expect(asked).toEqual(['/a.svg', '/a.webp', '/b.webp']);
  setTheme('light');
  setTheme('dark');
  expect(asked).toEqual(['/a.svg', '/a.webp', '/b.webp', '/a-light.webp']);
});
