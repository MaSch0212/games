// A level of the player's as the question before sharing shows it.
import { EDITOR_COLS } from '../core/check.js';
import { levelPicture } from '../game/level-picture';

const ROWS = 14; // of a taller level the upper part

export function SharePicture(props: { rows: string[] }) {
  const rows = () => props.rows.slice(0, ROWS);
  return <img src={levelPicture({ id: `share:${rows().join('|')}`, rows: rows(), cols: EDITOR_COLS }, 240) || undefined} alt="" />;
}
