// What a tip rests on, in words: how many clues of each kind it rims on the board, for the note that goes with it.
import { t } from '../i18n';

/** The kinds a tip's clues come in: a count on an empty cell, a honey count, a line clue, a patch. */
export type ClueKind = 'count' | 'radius' | 'line' | 'patch';

/**
 * The clues of a tip by kind, in the order players learn them: [kind, how many][]. `from`: 'c<cell>' (a count, or a
 * honey count when the cell holds honey), 'l<line>', 'p<patch>'.
 */
export function tipClues(board: { honey: ArrayLike<number> }, from: string[]): [ClueKind, number][] {
  const n: Record<ClueKind, number> = { count: 0, radius: 0, line: 0, patch: 0 };
  for (const f of from) {
    if (f[0] === 'l') n.line++;
    else if (f[0] === 'p') n.patch++;
    else if (f[0] === 'c' || f[0] === 'r') n[f[0] === 'r' || board.honey[+f.slice(1)] ? 'radius' : 'count']++;
  }
  return (['count', 'radius', 'line', 'patch'] as const).filter((k) => n[k]).map((k) => [k, n[k]]);
}

/** "1 number, 2 line clues" (and the honey left when the tip counts it); empty when the tip rests on no clue. */
export function tipCluesText(board: { honey: ArrayLike<number> }, tip: { from: string[]; total?: boolean }): string {
  const parts = tipClues(board, tip.from).map(([k, n]) => t(`tip.kind.${k}.${n === 1 ? 'one' : 'many'}`, { n }));
  if (tip.total) parts.push(t('tip.kind.total'));
  return parts.join(', ');
}
