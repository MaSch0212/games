// Sharing a level of the player's: its picture, and the question where the Workshop asks it (the editor's frame has its own).
import { createSignal } from 'solid-js';
import { username } from '../../shared/account';
import { ShareDialog } from '../../shared/edit/ShareDialog';
import { EDITOR_COLS } from '../core/check.js';
import { levelPicture } from '../game/level-picture';
import { mine, type MyBubbleLevel } from '../state/mine';

export const AUTHOR = 'games.bubbles.author';
const ROWS = 14; // of a taller level the upper part

export function SharePicture(props: { rows: string[] }) {
  const rows = () => props.rows.slice(0, ROWS);
  return <img src={levelPicture({ id: `share:${rows().join('|')}`, rows: rows(), cols: EDITOR_COLS }, 240) || undefined} alt="" />;
}

export function ShareLevel(props: { level: MyBubbleLevel; onClose: () => void }) {
  const { id, rows } = props.level;
  const [name, setName] = createSignal(props.level.name);
  /** The name is the level's from the moment it is used. */
  const keep = () => {
    const l = mine.find(id), n = name().trim();
    if (l && n && n !== l.name) mine.update(id, n, l.rows, l.seed, !!l.powers);
  };
  return (
    <ShareDialog name={name()} onName={setName} picture={() => <SharePicture rows={rows} />} authorKey={AUTHOR} author={username() ?? undefined}
      onShare={(author) => { keep(); return mine.publish(id, author); }} address={() => { keep(); return `/bubbles/editor/${id}`; }} onClose={props.onClose} />
  );
}
