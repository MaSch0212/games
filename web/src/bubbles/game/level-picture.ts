// A small picture of a level's bubbles, for the daily challenges' card: its rows as dots in their colours on the hex
// grid (special bubbles in grey, each a shade of its own). Drawn once per level and size.
import { charCell, colorOf } from '../core/engine.js';
import type { BubbleLevel } from '../levels';
import { COLS } from './renderer.js';

const cache = new Map<string, string>();

export function levelPicture(l: Pick<BubbleLevel, 'id' | 'rows' | 'cols'>, width: number): string {
  const key = `${l.id}:${width}`;
  const known = cache.get(key);
  if (known) return known;
  const cols = l.cols, rows = l.rows.length;
  const d = width / (cols + 0.5), dy = d * 0.866;
  const height = Math.ceil(d + (rows - 1) * dy);
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.scale(dpr, dpr);
  l.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const cell = charCell(ch);
      if (!cell) return;
      const col = colorOf(cell);
      const x = d / 2 + c * d + (r % 2 ? d / 2 : 0), y = d / 2 + r * dy;
      const grad = g.createRadialGradient(x - d * 0.15, y - d * 0.15, d * 0.05, x, y, d * 0.5);
      const tones = col ? COLS[col]! : ['#d7dbe6', '#9aa1b5', '#5c6378'];
      grad.addColorStop(0, tones[0]);
      grad.addColorStop(0.6, tones[1]);
      grad.addColorStop(1, tones[2]);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, d * 0.46, 0, Math.PI * 2);
      g.fill();
    });
  });
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
}
