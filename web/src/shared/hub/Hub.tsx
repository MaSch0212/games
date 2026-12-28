// A game's overview, the same for every game (docs/game-frame.md): Levels, Challenges, Endless, Workshop. What a game has
// of its own it brings along (HubGame). The address says which view is open (#daily, #rush), so coming back from a level
// shows the same one.
import { useLocation, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, onMount, Show } from 'solid-js';
import { setTesting, testing } from '../../crates/state/testing';
import { signInEnabled } from '../account';
import { t as menuText } from '../account-ui';
import { useCameFrom } from '../back';
import { feedbackOn, openFeedback } from '../feedback';
import { Icon } from '../Icon';
import { createLevelFilters } from '../LevelFilters';
import { usePageClass } from '../page';
import { PageFrame, type PageTab } from '../page/PageFrame';
import { pendingUpdate } from '../pwa';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { UpdateMessage } from '../UpdateMessage';
import type { AnyLevel, Hub, HubGame, HubView } from './game';
import { levelsView } from './Levels';
import { useHubScroll } from './scroll';
import { t } from './strings';
import './levels.css';

export function HubPage(props: { game: HubGame }) {
  const game = props.game;
  usePageClass('hub', game.title);
  const { returned, settled } = useHubScroll(game.path);
  const location = useLocation(), navigate = useNavigate(), cameFrom = useCameFrom();
  const filters = createLevelFilters<AnyLevel>((goal, l) => game.done(l) && game.missing(goal, l));
  const groups: Record<string, HubView[]> = { levels: [levelsView], challenges: game.challenges, endless: game.endless, workshop: game.workshop };
  const open = createMemo(() => location.hash.slice(1));
  const tab = createMemo(() => Object.keys(groups).find((g) => groups[g].some((v) => v.id === open())) ?? 'levels');
  const view = createMemo(() => groups[tab()].find((v) => v.id === open()) ?? groups[tab()][0]);
  // a filter goes along to the tabs that have one
  const go = (id: string) => navigate(`${game.path}${groups.challenges.some((v) => v.id === id) ? '' : filters.query()}${id ? `#${id}` : ''}`, { replace: true, scroll: false });
  let first = true;
  const hub: Hub = { game, filters, go, settled, get returned() { return returned && first; } };
  const made = createMemo(() => { const v = view().make(hub); queueMicrotask(() => requestAnimationFrame(() => requestAnimationFrame(() => { first = false; }))); return v; });
  onMount(() => game.refresh());
  // one that comes while the page is open waits for the next visit, so nothing moves under a finger
  const updated = !!pendingUpdate();
  const [help, setHelp] = createSignal(false);
  const tabs = (): PageTab[] => [
    { id: 'levels', name: t('levels'), icon: 'layout-grid' },
    { id: 'challenges', name: t('challenges'), icon: 'trophy', dot: game.today()?.waiting && tab() !== 'challenges' ? t('waiting') : undefined },
    { id: 'endless', name: t('endless'), icon: 'infinity' },
    { id: 'workshop', name: t('workshop'), icon: 'hammer' },
  ];
  return (
    <>
      <PageFrame title={game.title} mark={game.mark} back={{ href: '/', label: t('games') }} tabs={tabs()} tab={tab()} onTab={(id) => go((groups[id].find((v) => !v.skip?.()) ?? groups[id][0]).id)} class="ui-hub"
        more={[
          { icon: 'question', name: t('help'), onClick: () => setHelp(true), sfx: 'open' },
          { icon: 'settings', name: menuText('settings'), href: '/settings', state: cameFrom() },
          { icon: 'medal', name: menuText('achievements'), href: `/achievements#${game.id}`, state: cameFrom() },
          ...(signInEnabled() ? [{ icon: 'podium', name: menuText('leaderboard'), href: `/leaderboard#${game.id}`, state: cameFrom() }] : []),
          ...(feedbackOn() ? [{ icon: 'megaphone', name: 'Feedback', onClick: () => openFeedback({ place: 'Overview', game: game.id }), sfx: 'open' }] : []),
        ]}
        corner={<>{made().corner?.()}</>}
        aside={<>
          <Show when={updated && pendingUpdate()}><UpdateMessage /></Show>
          <Show when={groups[tab()].length > 1}>
            <div class="ui-hub-views"><Choice label={t('views')} options={groups[tab()].map((v) => ({ id: v.id, name: v.name }))} value={view().id} onChange={go} /></div>
          </Show>
          <Show when={testing()}>
            <p class="ui-testing" role="note"><Icon name="flask-conical" class="ui-i" /><span>{t('testing')}</span><Button onClick={() => setTesting(false)}>{t('testingOff')}</Button></p>
          </Show>
          {made().aside?.()}
        </>}>
        {made().main()}
      </PageFrame>
      {game.over?.(hub)}
      <Show when={help()}>{game.help(() => setHelp(false))}</Show>
    </>
  );
}
