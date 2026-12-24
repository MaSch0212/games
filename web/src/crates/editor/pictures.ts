// Pictures drawn with the game's own renderer: the editor's tile swatches and the level thumbnails of the workshop.
// Each is drawn once off screen and kept as an image. Without a 2D context (tests) they are empty.
import { parseLevel } from '../core/engine.js';
import { dressedAs, pixelRatio } from '../game/paint.js';
import { createRenderer } from '../game/renderer.js';
import { christmasDays, holiday, now } from '../../shared/holiday';
import { theme } from '../../shared/theme';
import { wardrobe } from '../state/outfit';

function offscreen<T>(w: number, h: number, use: (r: ReturnType<typeof createRenderer>, canvas: HTMLCanvasElement) => T): T | null {
  if (!document.createElement('canvas').getContext('2d')) return null;
  const stage = document.createElement('div');
  stage.style.cssText = `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;visibility:hidden;`;
  const canvas = document.createElement('canvas');
  stage.append(canvas);
  document.body.append(stage);
  const r = createRenderer(canvas, stage);
  try { return use(r, canvas); } finally { r.destroy(); stage.remove(); }
}

const thumbs = new Map<string, string>();

/**
 * A picture of a level at its start, fitting about w × h CSS pixels (as a data URL, '' without canvas). In the theme
 * shown and in the looks of the day, a holiday's and Pim's outfit: called where Solid tracks it, it is drawn again when they change.
 * `plain`: without them, as the editor shows the level.
 */
export function levelPicture(rows: string[], w = 220, h = 160, plain = false): string {
  const today = plain ? null : holiday(), worn = plain ? null : wardrobe.worn(), scarf = today === 'christmas' && christmasDays(now());
  const key = `${theme()}|${today}|${worn}|${scarf}|${w}x${h}@${pixelRatio()}|${rows.join('\n')}`; // drawn at the screen's pixel density
  let url = thumbs.get(key);
  if (url === undefined) {
    url = (dressedAs(today, worn, scarf, () => offscreen(w, h, (r, canvas) => {
      const L = parseLevel(rows);
      r.load(L, L.start, { intro: false });
      return canvas.toDataURL();
    })) as string | undefined) ?? '';
    if (thumbs.size > 300) thumbs.clear();
    thumbs.set(key, url);
  }
  return url;
}

const swatches = new Map<string, Map<string, string>>(); // by theme

/**
 * One picture per tile, as data URLs. All tiles are drawn in one row, each between walls (so lasers and joins stay
 * inside their cell), the wall next to a floor so that it is drawn, then cut apart. Always the plain tiles: a holiday's
 * snow on the walls would hang into the pictures.
 */
export function tileSwatches(tiles: string[]): Map<string, string> {
  const shown = theme();
  const known = swatches.get(shown);
  if (known) return known;
  const out = new Map<string, string>();
  const others = tiles.filter((c) => c !== '#' && c !== ' ' && c !== '@');
  // the player stands on the floor tile's left; the floor is the cell after it, the wall the cell after that
  const middle = ['@', ' ', ' ', '#', ...others.flatMap((c) => ['#', c])].join('') + '#';
  const rows = ['#'.repeat(middle.length + 1), '#' + middle, '#'.repeat(middle.length + 1)];
  const cellOf = (ch: string): number => {
    if (ch === '@') return 1;
    if (ch === ' ') return 3;
    if (ch === '#') return 4;
    return 6 + others.indexOf(ch) * 2;
  };
  const size = 40;
  dressedAs(null, null, false, () => offscreen((rows[0].length + 1) * size, 4 * size, (r, canvas) => {
    const L = parseLevel(rows);
    r.load(L, L.start, { intro: false, all: true });
    const { tile, pad } = r.geometry();
    const scale = canvas.width / parseFloat(canvas.style.width);
    const cut = document.createElement('canvas');
    cut.width = cut.height = Math.round(tile * scale);
    const g = cut.getContext('2d')!;
    for (const ch of tiles) {
      g.clearRect(0, 0, cut.width, cut.height);
      g.drawImage(canvas, (pad + cellOf(ch) * tile) * scale, (pad + tile) * scale, tile * scale, tile * scale, 0, 0, cut.width, cut.height);
      out.set(ch, cut.toDataURL());
    }
  }));
  swatches.set(shown, out);
  return out;
}
