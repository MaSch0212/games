// What the overview and a game's tab share: how much is earned, and a card with achievements in it.
import { For, Show, type JSX } from 'solid-js';
import { dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Card } from '../shared/ui/Card';
import { HolidayEdge } from '../shared/page/HolidayEdge';
import { Progress } from '../shared/ui/Progress';
import { Medal } from './Medal';
import { achievements, isSecret, type Def, type Medal as MedalKind } from './store';
import { fmtPercent, lang, t } from './strings';
import { share, type Stats } from './sync';

export const fmt = (n: number) => n.toLocaleString(lang);
export const MEDALS: MedalKind[] = ['gold', 'silver', 'bronze'];
export type Counts = Record<MedalKind, number>;

/** What is earned of these achievements: `done` of `total` have a medal, `earned` of `tiers` medals. */
export function countOf(defs: Def[]) {
  const n: Counts = { gold: 0, silver: 0, bronze: 0 };
  let earned = 0, tiers = 0, done = 0;
  for (const d of defs) {
    const k = Math.min(achievements.earned(d.id), d.tiers.length);
    tiers += d.tiers.length;
    earned += k;
    if (k) done++;
    for (let i = 0; i < k; i++) n[d.tiers[i].medal]++;
  }
  return { ...n, earned, tiers, done, total: defs.length };
}
/** The best medal among them. */
export const bestOf = (n: Counts) => MEDALS.find((m) => n[m] > 0);

export const MedalCounts = (props: { counts: Counts }) => (
  <span class="ui-ach-counts">
    <For each={MEDALS}>{(m) => <span role="img" aria-label={`${fmt(props.counts[m])} ${t(m)}`}><i class="ui-medal-dot" data-medal={m} />{fmt(props.counts[m])}</span>}</For>
  </span>
);

/** The first card of a tab: all that is earned, beside a picture. */
export function Total(props: { defs: Def[]; picture: JSX.Element }) {
  const c = () => countOf(props.defs);
  return (
    <Card lit class="ui-ach-total" edge={<HolidayEdge />}>
      {props.picture}
      <div>
        <h2>{t('earnedOf', { n: fmt(c().done), total: fmt(c().total) })}</h2>
        <span class="ui-ach-of">{t('medalsOf', { n: fmt(c().earned), total: fmt(c().tiers) })}</span>
        <MedalCounts counts={c()} />
      </div>
    </Card>
  );
}

/** A game's icon in a ring that fills with its medals. */
export const Ring = (props: { game: string; icon: string; value: number; size: number }) => (
  <span class="ui-ach-ring" style={{ '--size': `${props.size}px`, '--game': `var(--ui-game-${props.game}, var(--ui-accent-text))`, '--ring': `var(--ui-ring-${props.game}, var(--ui-accent))`, '--full': `${props.value * 360}deg` }} aria-hidden="true">
    <span><Icon name={props.icon} class="ui-i" /></span>
  </span>
);

/** Which achievements show their medals one by one; kept by the page, so turning the device closes none. */
export type Opened = { has: (key: string) => boolean; toggle: (key: string) => void };

const day = (ms: number) => new Date(ms).toLocaleDateString(dateLang(lang), { year: 'numeric', month: 'long', day: 'numeric' });

function Item(props: { def: Def; stats: Stats | null | undefined; dots?: boolean; list: string; opened: Opened }) {
  const d = props.def, key = `${props.list}:${d.id}`, id = `goals-${props.list}-${d.id.replace('.', '-')}`;
  const n = () => Math.min(achievements.earned(d.id), d.tiers.length);
  const secret = () => isSecret(d);
  const next = () => d.tiers[n()];
  const goal = () => (next() ?? d.tiers[d.tiers.length - 1]).goal;
  const value = () => Math.min(achievements.value(d.id), goal());
  const open = () => !secret() && props.opened.has(key);
  const percent = (tier: number) => { const p = share(props.stats, d.game, d.id, tier); return p === null ? null : fmtPercent(p); };
  const got = (tier: number) => tier < n();
  const medal = (tier: number) => (got(tier) ? d.tiers[tier].medal : 'none');
  return (
    <li class="ui-ach-item" data-id={d.id}>
      <Medal medal={n() ? d.tiers[n() - 1].medal : undefined} icon={d.icon} secret={secret()} />
      <div class="ui-ach-body">
        <div class="ui-ach-line">
          <strong>{secret() ? t('hidden') : d.title()}</strong>
          <Show when={!secret()}>
            <Show when={next()} fallback={<span class="ui-ach-done"><Icon name="circle-check" class="ui-i" />{t('done')}</span>}>
              <span class="ui-ach-state">{t('progress', { n: fmt(value()), goal: fmt(goal()) })}</span>
            </Show>
          </Show>
        </div>
        <p>{secret() ? t('hiddenText') : d.text(goal())}</p>
        <Show when={!secret() && next()}><Progress value={value()} max={goal()} label={d.title()} /></Show>
        <Show when={!secret() && props.dots && !open()}>
          <div class="ui-ach-dots">
            <For each={d.tiers}>{(tier, i) => (
              <span classList={{ 'ui-on': got(i()) }}>
                <i class="ui-medal-dot" data-medal={medal(i())} />
                <span class="ui-unseen">{t(tier.medal)}, {got(i()) ? t('earned') : t('notYet')}</span>
                <Show when={percent(i())}>{(p) => <span title={t('players', { p: p() })}>{p()}</span>}</Show>
              </span>
            )}</For>
          </div>
        </Show>
        <Show when={open()}>
          <ul class="ui-ach-goals" id={id}>
            <For each={d.tiers}>{(tier, i) => (
              <li>
                <i class="ui-medal-dot" data-medal={medal(i())} />
                <span>
                  <b>{t(tier.medal)}: {d.text(tier.goal)}</b>
                  <small>
                    {got(i()) ? t('earnedOn', { date: day(achievements.earnedAt(d.id)[i()]) }) : t('notYet')}
                    <Show when={percent(i())}>{(p) => <> · {t('players', { p: p() })}</>}</Show>
                  </small>
                </span>
              </li>
            )}</For>
          </ul>
        </Show>
      </div>
      <Show when={!secret()}>
        <button type="button" class="ui-ach-tap" aria-expanded={open()} aria-controls={open() ? id : undefined} aria-label={t('goals', { name: d.title() })}
          data-sfx={open() ? 'close' : 'open'} onClick={() => props.opened.toggle(key)} />
      </Show>
    </li>
  );
}

/** A card with achievements. `list`: its name for `opened`; `counted`: how many of them are earned, at the right; `dots`: how many players have each medal. */
export function Items(props: { list: string; title: string; defs: Def[]; stats: Stats | null | undefined; opened: Opened; counted?: boolean; dots?: boolean; ref?: (el: HTMLElement) => void }) {
  const c = () => countOf(props.defs);
  return (
    <Card class="ui-ach-card" label={props.title}>
      <div class="ui-ach-head">
        <h2 tabIndex={-1} ref={props.ref}>{props.title}</h2>
        <Show when={props.counted}><span>{t('progress', { n: fmt(c().done), goal: fmt(c().total) })}</span></Show>
      </div>
      <ul class="ui-ach-items"><For each={props.defs}>{(d) => <Item def={d} stats={props.stats} dots={props.dots} list={props.list} opened={props.opened} />}</For></ul>
    </Card>
  );
}
