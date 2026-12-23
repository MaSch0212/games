// Zen had a tab of its own until 1.10.0 and is under Endless now. Who played it before is told so once, in Bubbles'
// overview (ui/ZenMoved.tsx) and in What's new (shared/news.ts).
import { arcade } from './arcade';
import { save } from './save';

const MARK = 'zen-moved'; // among the help seen, so it goes along with the account

/** Points or a waiting board, on this device or from the account. */
export const playedZen = () => arcade.zenTotal() > 0 || !!arcade.zenBoard();
/** Whether the player still has to be told in the overview. */
export const zenMoved = () => playedZen() && !save.seen(MARK);
/** Told, or found without: for good. */
export const zenFound = () => save.markSeen(MARK);
