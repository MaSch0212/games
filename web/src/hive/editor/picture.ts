// A small picture of a Hive comb for the Workshop's cards and the share dialog: every cell in its own shape (hexagon,
// octagon, square or block, as the level's tiling draws it), flat: wax for a cap, amber for open honey, dark comb for
// an open empty cell, gaps left out. Data URLs, kept per comb and size.
import { parse } from '../core/rules.js';

const cache = new Map<string, string>();
const COLOURS = { cap: '#e7c46f', honey: '#f3a621', comb: '#4d3624', edge: '#7a5a22' };

/** What a picture needs of a level: its cells, and the tiling they are drawn in. */
export type PictureLevel = { w: number; h: number; rows: string[]; marks: string[]; lines: unknown[]; tiling?: string; blocks?: string[] };
type Shape = { points: [number, number][]; fill: 'cap' | 'honey' | 'comb' };

/** The comb's cells as polygons (board units) with their fill. */
export function combShapes(level: PictureLevel): Shape[] {
  const board = parse(level as Parameters<typeof parse>[0]);
  const out: Shape[] = [];
  for (let c = 0; c < board.n; c++) {
    const [x, y] = board.pos[c], ch = level.rows[y][x];
    const [cx, cy] = board.geo.centre(board, c);
    const points = board.geo.outline(board, c).points.map(([px, py]: [number, number]) => [cx + px, cy + py] as [number, number]);
    out.push({ points, fill: ch === 'H' ? 'honey' : ch === 'E' ? 'comb' : 'cap' });
  }
  return out;
}

/** The picture of a level's comb at most `size` CSS px wide and tall; '' where there is no canvas. */
export function combPicture(level: PictureLevel, size: number): string {
  const key = `${size}|${level.tiling ?? 'hex'}|${level.rows.join('/')}|${level.blocks?.join('/') ?? ''}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  let url = '';
  try {
    const shapes = combShapes(level);
    if (!shapes.length) throw new Error('empty');
    const xs = shapes.flatMap((s) => s.points.map((p) => p[0])), ys = shapes.flatMap((s) => s.points.map((p) => p[1]));
    const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0;
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const u = Math.min(size / bw, size / bh) * dpr, pad = Math.max(1, u * 0.06);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(bw * u + 2 * pad)); canvas.height = Math.max(1, Math.ceil(bh * u + 2 * pad));
    const g = canvas.getContext('2d');
    if (g) {
      for (const s of shapes) {
        // a little inside its outline, so neighbours show a seam
        const [mx, my] = s.points.reduce((a, p) => [a[0] + p[0] / s.points.length, a[1] + p[1] / s.points.length], [0, 0]);
        g.beginPath();
        for (const [px, py] of s.points) g.lineTo(pad + (mx + (px - mx) * 0.94 - x0) * u, pad + (my + (py - my) * 0.94 - y0) * u);
        g.closePath();
        g.fillStyle = COLOURS[s.fill];
        g.fill();
        g.lineWidth = Math.max(1, u * 0.08); g.strokeStyle = COLOURS.edge; g.stroke();
      }
      url = canvas.toDataURL();
    }
  } catch { /* no canvas here (tests), or no cells */ }
  cache.set(key, url);
  return url;
}
