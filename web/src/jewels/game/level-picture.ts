// A small picture of a level's board for the lists, drawn once per level, size and theme.
import { EMPTY, GAP } from '../core/cells.js';
import { initialState, loadLevel } from '../core/engine.js';
import { theme } from '../../shared/theme';
import type { JewelLevel } from '../levels';
import { ICE, paintCell, paintIce } from './jewel-art.js';

const cache = new Map<string, string>();
const WELL = { dark: '#1b2030', light: '#dfe5f0' };

export function levelPicture(l: JewelLevel, width: number): string {
  const key = `${l.id}:${width}:${theme()}:${l.rows.join('')}`;
  const known = cache.get(key);
  if (known != null) return known;
  const L = loadLevel(l), st = initialState(L), u = width / L.cols, dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(u * L.rows * dpr);
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.scale(dpr * u, dpr * u);
  st.cells.forEach((v, i) => {
    if (v === GAP) return;
    const x = i % L.cols, y = Math.floor(i / L.cols);
    g.fillStyle = WELL[theme()];
    g.beginPath(); g.roundRect(x + 0.03, y + 0.03, 0.94, 0.94, 0.2); g.fill();
    if (st.frost[i]) paintIce(g, x, y, st.frost[i]!, ICE[theme()]);
    if (v === EMPTY) return;
    g.save(); g.translate(x + 0.5, y + 0.5); g.scale(0.39, 0.39); paintCell(g, v); g.restore();
  });
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
}
