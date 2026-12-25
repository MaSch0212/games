// All games: all that is earned, the shelf with a card per game, what is almost there, what was earned last, the players
// with the most and the achievements over all games. That is the order on a phone; achievements.css places them elsewhere.
import { createMemo, For, Show, type JSX } from 'solid-js';
import { dateLang } from '../shared/i18n';
import { Card } from '../shared/ui/Card';
import { StateCard } from '../shared/ui/StateCard';
import type { GameName } from './AchievementsPage';
import { Medal } from './Medal';
import { bestOf, countOf, Items, Total, type Opened } from './parts';
import { Shelf, type ShelfGame } from './Shelf';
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

/** `collectors`: the card with the players; `onGame` opens a game; `over`: nothing leads away from the level. */
export function Overview(props: { games: ShelfGame[]; game: (id: string) => GameName; onGame: (id: string) => void; stats: Stats | null | undefined; opened: Opened; over?: boolean; collectors: JSX.Element }) {
  const all = () => achievements.defs();
  const recent = createMemo(() => recentOf(all()));
  const near = createMemo(() => almostThere(all(), 3), [], { equals: (a, b) => a.length === b.length && a.every((d, i) => d === b[i]) });
  return (
    <div class="ui-ach-overview">
      <div class="ui-ach-o-total"><Total defs={all()} picture={<Medal medal={bestOf(countOf(all()))} icon="medal" size={76} />} /></div>
      <div class="ui-ach-o-shelf"><Shelf games={props.games} onGame={props.onGame} /></div>
      <Show when={near().length}><div class="ui-ach-o-near"><Items list="near" title={t('near')} defs={near()} stats={props.stats} opened={props.opened} /></div></Show>
      <div class="ui-ach-o-recent">
        <Show when={recent().length} fallback={<StateCard mood="happy" title={t('none')} text={t('noneText')} action={props.over ? undefined : { name: t('play'), icon: 'play', href: '/' }} />}>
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
      </div>
      <div class="ui-ach-o-collectors">{props.collectors}</div>
      <div class="ui-ach-o-all"><Items list="global" title={t('allGames')} defs={all().filter((d) => d.game === 'global')} stats={props.stats} opened={props.opened} counted /></div>
    </div>
  );
}
