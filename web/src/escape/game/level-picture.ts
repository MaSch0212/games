// A small picture of a level: its field as it starts, for the overview, the Workshop and the question before sharing.
import { theme } from '../../shared/theme';
import type { Layout } from '../core/types';
import { boundsOf, drawBoard, viewOfLayout, type View } from './paint';

const cache = new Map<string, string>();
const MOST = 200;

/** `v` drawn into at most width by height px, as a data URL ('' where there is no canvas). */
export function pictureOf(v: View, width: number, height = width): string {
  const box = boundsOf(v), t = Math.min(width / box.w, height / box.h), dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(box.w * t * dpr); canvas.height = Math.round((box.h * t + 0.1 * t) * dpr);
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.setTransform(dpr, 0, 0, dpr, -box.x * t * dpr, -box.y * t * dpr);
  drawBoard(g, v, t);
  return canvas.toDataURL();
}

export function levelPicture(l: Layout, width: number, height = width): string {
  const key = [theme(), width, height, ...l.rows, '', ...l.blocks, '', ...l.kinds, '', ...l.exits].join('|');
  let made = cache.get(key);
  if (made === undefined) {
    made = pictureOf(viewOfLayout(l), width, height);
    if (cache.size >= MOST) cache.delete(cache.keys().next().value!);
    cache.set(key, made);
  }
  return made;
}
