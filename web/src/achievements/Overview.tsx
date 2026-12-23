// The first tab: all that is earned, a card per game, what is almost there, the players with the most, what was earned
// last, and the achievements over all games.
import { createMemo, For, Show, type JSX } from 'solid-js';
import { dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Card } from '../shared/ui/Card';
import { StateCard } from '../shared/ui/StateCard';
import type { GameName } from './AchievementsPage';
import { Medal } from './Medal';
import { bestOf, countOf, fmt, Items, MedalCounts, Ring, Total, type Opened } from './parts';
import { achievements, almostThere, type Def } from './store';
import { lang, t } from './strings';
import type { Stats } from './sync';

const DAY = 86_400_000;
/** "today", "yesterday", "14 December"; with the year when it is another one. */
export function when(ms: number, now = Date.now()): string {
  const midnight = (x: number) => new Date(x).setHours(0, 0, 0, 0);
  const ago = Math.round((midnight(now) - midnight(ms)) / DAY); // (rounded: a day may have 23 hours)
  if (ago === 0 || ago === 1) return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-ago, 'day');
  const year = new Date(ms).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return new Date(ms).toLocaleDateString(dateLang(lang), { day: 'numeric', month: 'long', year });
}

/** The achievements earned last, each once with its highest medal. */
export const recentOf = (defs: Def[], n = 3) => defs
  .flatMap((d) => { const at = achievements.earnedAt(d.id).slice(0, d.tiers.length); return at.length ? [{ d, tier: at.length - 1, at: at[at.length - 1] }] : []; })
  .sort((a, b) => b.at - a.at).slice(0, n);

/** `collectors`: the card with the players; `onGame` opens a game's tab; `over`: nothing leads away from the level. */
export function Overview(props: { game: (id: string) => GameName; onGame: (id: string) => void; stats: Stats | null | undefined; opened: Opened; over?: boolean; collectors: JSX.Element }) {
  const all = () => achievements.defs();
  const recent = createMemo(() => recentOf(all()));
  const near = createMemo(() => almostThere(all(), 3), [], { equals: (a, b) => a.length === b.length && a.every((d, i) => d === b[i]) });
  return (
    <div class="ui-ach-cols ui-ach-overview">
      <div class="ui-ach-col">
        <Total defs={all()} picture={<Medal medal={bestOf(countOf(all()))} icon="medal" size={76} />} />
        <For each={achievements.sources()}>{(s) => {
          const c = () => countOf(s.defs);
          return (
            <button type="button" class="ui-card ui-card-link ui-ach-game" data-sfx="toggle" onClick={() => props.onGame(s.game)}>
              <Ring game={s.game} icon={props.game(s.game).icon} value={c().tiers ? c().earned / c().tiers : 0} size={54} />
              <span class="ui-ach-body">
                <span class="ui-ach-line"><strong>{props.game(s.game).name}</strong><span>{t('progress', { n: fmt(c().done), goal: fmt(c().total) })}</span></span>
                <MedalCounts counts={c()} />
              </span>
              <Icon name="chevron-right" class="ui-i" />
            </button>
          );
        }}</For>
      </div>
      <div class="ui-ach-col">
        <Show when={!recent().length}><StateCard mood="happy" title={t('none')} text={t('noneText')} action={props.over ? undefined : { name: t('play'), icon: 'play', href: '/' }} /></Show>
        <Show when={near().length}><Items list="near" title={t('near')} defs={near()} stats={props.stats} opened={props.opened} /></Show>
        {props.collectors}
      </div>
      <div class="ui-ach-col">
        <Show when={recent().length}>
          <Card class="ui-ach-card" label={t('recent')}>
            <div class="ui-ach-head"><h2>{t('recent')}</h2></div>
            <ul class="ui-ach-items">
              <For each={recent()}>{(r) => (
                <li class="ui-ach-recent">
                  <Medal medal={r.d.tiers[r.tier].medal} icon={r.d.icon} size={46} label={t(r.d.tiers[r.tier].medal)} />
                  <span><strong>{r.d.title()}</strong><small>{r.d.game === 'global' ? t('allGames') : props.game(r.d.game).name} · {when(r.at)}</small></span>
                </li>
              )}</For>
            </ul>
          </Card>
        </Show>
        <Items list="global" title={t('allGames')} defs={all().filter((d) => d.game === 'global')} stats={props.stats} opened={props.opened} counted />
      </div>
    </div>
  );
}
