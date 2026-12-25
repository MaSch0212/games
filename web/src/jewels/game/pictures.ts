// Single cells as small pictures (data URLs): the goals beside the board, the Options, a week's theme, the editor's tools.
import { cell, KEY, parseCell, STONE } from '../core/cells.js';
import { theme } from '../../shared/theme';
import { ICE, paintCell, paintIce } from './jewel-art.js';

const SIZE = 192, cache = new Map<string, string>();

/** What `paint` draws in a box from -1.15 to 1.15; '' where there is no canvas (tests). */
function picture(key: string, paint: (g: CanvasRenderingContext2D) => void): string {
  const known = cache.get(key);
  if (known != null) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.translate(SIZE / 2, SIZE / 2);
  g.scale(SIZE / 2.3, SIZE / 2.3);
  paint(g);
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
}
const small = (g: CanvasRenderingContext2D, v: number, x: number, y: number, size: number) => { g.save(); g.translate(x, y); g.scale(size, size); paintCell(g, v); g.restore(); };

/** A cell as the level files write it ('a.', 'S2', 'K.'). */
export const cellPicture = (text: string) => picture(text, (g) => paintCell(g, parseCell(text)));
const icy = (g: CanvasRenderingContext2D, layers: number) => { g.save(); g.scale(2, 2); g.translate(-0.5, -0.5); paintIce(g, 0, 0, layers, ICE[theme()]); g.restore(); };
export const icePicture = (layers = 1) => picture(`ice${layers}${theme()}`, (g) => icy(g, layers));

/** The sign of each feature (core/generator.js FEATURES), and of plain levels. */
export const featurePicture = (id: string): string => {
  switch (id) {
    case 'frost': return picture(`frost${theme()}`, (g) => { icy(g, 1); small(g, cell(4), 0, 0, 0.72); });
    case 'chain': return cellPicture('ax');
    case 'stone': return picture('stone', (g) => paintCell(g, cell(0, STONE, 2)));
    case 'keys': return picture('keys', (g) => paintCell(g, cell(0, KEY)));
    case 'fuse': return cellPicture('bE');
    case 'lantern': return cellPicture('bl');
    case 'treasure': return picture('treasure', (g) => paintCell(g, cell(0, STONE, 0, 0, true)));
    case 'turn': return picture('turn', (g) => { [[-0.52, -0.52, 1], [0.52, -0.52, 5], [0.52, 0.52, 3], [-0.52, 0.52, 2]].forEach(([x, y, c]) => small(g, cell(c!), x!, y!, 0.5)); });
    case 'puzzle': return picture('puzzle', (g) => { [[-0.62, 0.45], [0, -0.45], [0.62, 0.45]].forEach(([x, y]) => small(g, cell(6), x!, y!, 0.54)); });
    case 'collect': return picture('collect', (g) => { [[-0.45, 0.25, 4], [0.45, 0.25, 2], [0, -0.35, 1]].forEach(([x, y, c]) => small(g, cell(c!), x!, y!, 0.62)); });
    default: return cellPicture('e.');
  }
};
