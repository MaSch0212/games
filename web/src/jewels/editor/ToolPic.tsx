// The tools' pictures: a cell as the game draws it, or a sign for what is no single thing.
import { theme } from '../../shared/theme';
import { cellPicture, icePicture } from '../game/pictures';
import { brush, type ToolId } from './tools';
import './tool-pic.css';

/** A jewel that is drawn when the level starts. */
export const Any = () => <i class="jewels-pic-any">?</i>;

export function toolPicture(id: ToolId, fuse: number) {
  if (id === '*') return <Any />;
  if (id === 'gap' || id === 'empty') return <i class={`jewels-pic-${id}`} />;
  if (id === 'frost') { theme(); return icePicture(1); }
  return cellPicture(brush(id, { text: 'b.', frost: 0 }, { level: 1, fuse, puzzle: false }).text);
}
