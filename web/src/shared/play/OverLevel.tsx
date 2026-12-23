// Settings, achievements and the leaderboard over a level: nobody has to leave it to turn the music down. Closing leads
// back to the same move; a clock stands still meanwhile (the game asks `overlayOpen()`). It starts on the game's tab.
import { Dynamic } from 'solid-js/web';
import { AchievementsPage } from '../../achievements/AchievementsPage';
import { LeaderboardPage } from '../../leaderboard/LeaderboardPage';
import { SettingsPage } from '../../settings/SettingsPage';
import type { LevelPage } from '../page';

export type { LevelPage };

const PAGES = { settings: SettingsPage, achievements: AchievementsPage, leaderboard: LeaderboardPage };

/** `game`: its tab; on the leaderboard a mode's own board ("bubbles-rush"). `unsaved`: what is played now is not saved (AppPageProps), as `sure`. */
export const OverLevel = (props: { page: LevelPage; game: string; unsaved?: () => boolean; sure?: () => Promise<boolean>; onClose: () => void }) => (
  <Dynamic component={PAGES[props.page]} over={() => props.onClose()} unsaved={props.unsaved} sure={props.sure} start={props.page === 'leaderboard' ? props.game : props.game.split('-')[0]} />
);
