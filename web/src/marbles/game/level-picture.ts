// A small picture of a level: its board as it starts, for the overview, the Workshop and the question before sharing.
import { colourShapes } from '../../shared/prefs';
import { theme } from '../../shared/theme';
import { layoutOf } from '../core/level.js';
import type { Layout } from '../core/types';
import { drawField, fieldBox, viewOfLayout } from './paint';

const cache = new Map<string, string>();
const MOST = 200;
export type Box = { x: number; y: number; w: number; h: number };

/** `draw` into at most width by height px, `box` (in cells) of it, as a data URL ('' where there is no canvas). */
export function pictureOf(box: Box, width: number, height: number, draw: (g: CanvasRenderingContext2D, t: number) => void): string {
  const t = Math.min(width / box.w, height / box.h), dpr = Math.min(2, window.devicePixelRatio || 1), canvas = document.createElement('canvas');
  canvas.width = Math.round(box.w * t * dpr); canvas.height = Math.round(box.h * t * dpr);
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.setTransform(dpr, 0, 0, dpr, -box.x * t * dpr, -box.y * t * dpr);
  draw(g, t);
  return canvas.toDataURL();
}

/** The board, or only its part `part` (in cells). */
export function levelPicture(l: Layout, width: number, height = width, part?: Box): string {
  const key = [theme(), colourShapes(), width, height, part ? Object.values(part) : '', layoutOf(l), l.rows.length].join('/');
  let made = cache.get(key);
  if (made === undefined) {
    const v = viewOfLayout(l);
    made = pictureOf(part ?? fieldBox(v), width, height, (g, t) => drawField(g, v, t));
    if (cache.size >= MOST) cache.delete(cache.keys().next().value!);
    cache.set(key, made);
  }
  return made;
}
