// Settings, achievements and the leaderboard over a level: nobody has to leave it to turn the music down. Closing leads
// back to the same move; a clock stands still meanwhile (the game asks `overlayOpen()`). It starts on the game's tab.
import { createSignal, Match, Switch } from 'solid-js';
import { AchievementsContent } from '../../achievements/AchievementsPage';
import { LeaderboardContent } from '../../leaderboard/LeaderboardPage';
import { SettingsContent } from '../../settings/SettingsPage';
import { createI18n } from '../i18n';
import type { LevelPage } from '../page';
import { Dialog } from '../ui/Dialog';
import './over-level.css';

export type { LevelPage };

const { t } = createI18n({
  en: { settings: 'Settings', achievements: 'Achievements', leaderboard: 'Leaderboard' },
  de: { settings: 'Einstellungen', achievements: 'Erfolge', leaderboard: 'Bestenliste' },
});

export function OverLevel(props: { page: LevelPage; game: string; onClose: () => void }) {
  const [page, setPage] = createSignal(props.page), [tab, setTab] = createSignal(props.game);
  const open = (p: LevelPage) => { setTab(props.game); setPage(p); };
  return (
    <Dialog full text="start" width={720} label={t(page())} title={t(page())} class={`ui-over ui-over-${page()}`} onClose={() => props.onClose()}>
      <Switch>
        <Match when={page() === 'settings'}><SettingsContent over={open} /></Match>
        <Match when={page() === 'achievements'}><AchievementsContent tab={tab()} onTab={setTab} /></Match>
        <Match when={page() === 'leaderboard'}><LeaderboardContent tab={tab()} onTab={setTab} over={open} /></Match>
      </Switch>
    </Dialog>
  );
}
