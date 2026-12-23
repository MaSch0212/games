import { afterEach, expect, test, vi } from 'vitest';
import { deco, outfit, setDeco } from '../game/paint.js';
import { tileSwatches } from './pictures';

const drawn = vi.hoisted(() => [] as unknown[]);
vi.mock('../game/renderer.js', () => ({
  createRenderer: () => ({ load: () => drawn.push([deco(), outfit()]), geometry: () => ({ tile: 40, pad: 0 }), destroy() {} }),
}));
afterEach(() => { setDeco(null, null); vi.restoreAllMocks(); });

test('the pictures of the tiles are plain, whatever the holiday, and the level on the screen keeps its looks', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect() {}, drawImage() {} } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:,');
  setDeco('christmas', 'santa');
  expect(tileSwatches(['#', ' ', '@', '$']).size).toBe(4);
  expect(drawn).toEqual([[null, null]]);
  expect([deco(), outfit()]).toEqual(['christmas', 'santa']);
});
