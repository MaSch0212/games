// Settings, Achievements and Leaderboard: one page each, and the same lying over a level (shared/play/OverLevel.tsx), so
// nobody has to leave a level to turn the music down.
import { useLocation, useNavigate } from '@solidjs/router';
import { createSignal, For, type JSX } from 'solid-js';
import { signInEnabled } from '../account';
import { useBackState, useCameFrom } from '../back';
import { createI18n } from '../i18n';
import { usePageClass, type LevelPage } from '../page';
import { Button } from '../ui/Button';
import { PageFrame, type PageTab } from './PageFrame';

const { t } = createI18n({
  en: { games: 'Games', settings: 'Settings', achievements: 'Achievements', leaderboard: 'Leaderboard' },
  de: { games: 'Spiele', settings: 'Einstellungen', achievements: 'Erfolge', leaderboard: 'Bestenliste' },
});
/** In the order in which their buttons stand. */
const ICON: Record<LevelPage, string> = { achievements: 'medal', leaderboard: 'podium', settings: 'settings' };

/** What each of the three pages gets: `over` when it lies over a level (it closes it), `start`: the tab to begin with there (a game's id);
 * `unsaved`: whether loading the page again would end what is played (a run of Rush): what does so asks first; `sure`: the question itself, where another one fits (an editor). */
export type AppPageProps = { over?: () => void; start?: string; unsaved?: () => boolean; sure?: () => Promise<boolean> };

/** The open tab: on a page its address holds it (/leaderboard#crates; `first`, the first tab, has none), over a level nothing of it is in the address. */
export function useAppTab(page: LevelPage, first: string, props: AppPageProps): [() => string, (id: string) => void] {
  if (props.over) {
    const [tab, setTab] = createSignal(props.start ?? first);
    return [tab, setTab];
  }
  const location = useLocation(), navigate = useNavigate(), opened = useBackState();
  return [() => location.hash.slice(1) || first, (id) => navigate(`/${page}${id === first ? '' : `#${id}`}`, { replace: true, scroll: false, state: opened() })];
}

/** `page`: which one it is; `picker`: a GamePicker in place of the tabs; the buttons at the top right lead to the other two, except over a level. */
export function AppPage(props: { page: LevelPage; tabs?: PageTab[]; tab?: string; onTab?: (id: string) => void; picker?: JSX.Element; over?: () => void; aside?: JSX.Element; children: JSX.Element }) {
  if (!props.over) usePageClass(props.page, t(props.page));
  const cameFrom = useCameFrom();
  const others = () => (Object.keys(ICON) as LevelPage[]).filter((p) => p !== props.page && (p !== 'leaderboard' || signInEnabled()));
  return (
    <PageFrame title={t(props.page)} class={`ui-page-app ui-${props.page}`} back={props.over ? undefined : { href: '/', label: t('games') }} over={props.over}
      tabs={props.tabs} tab={props.tab} onTab={props.onTab} picker={props.picker} aside={props.aside}
      corner={props.over ? undefined : <For each={others()}>{(p) => <Button shape="round" icon={ICON[p]} label={t(p)} href={`/${p}`} state={cameFrom()} />}</For>}>
      {props.children}
    </PageFrame>
  );
}
