// The help cards' small boards as pictures, drawn by the game's own renderer as they start: what a clue looks like, and
// the other combs, for the Options of Endless.
import { theme } from '../../shared/theme';
import { newPlay } from '../core/game.js';
import { parse } from '../core/rules.js';
import { createRenderer } from './renderer.js';
import { sceneLevel } from './tutorial-scenes.js';

const kept = new Map<string, string>();

/** The picture of a scene (tutorial-scenes.js SCENES), four by three; '' where nothing can be drawn (tests). */
export function scenePicture(id: string): string {
  const key = `${theme()}|${id}`;
  const known = kept.get(key);
  if (known !== undefined) return known;
  let url = '';
  const canvas = document.createElement('canvas');
  if (canvas.getContext('2d')) {
    const stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:200px;height:150px';
    stage.append(canvas);
    document.body.append(stage);
    const board = parse(sceneLevel(id)), r = createRenderer(canvas, stage, board, { silent: true });
    r.load(newPlay(board));
    r.drawNow();
    url = canvas.toDataURL();
    r.destroy();
    stage.remove();
  }
  kept.set(key, url);
  return url;
}
