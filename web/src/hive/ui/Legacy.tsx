// Legacy, under Challenges (#legacy): the levels from before the difficulty was reworked (state/legacy.ts), all open, in
// three collections: the old campaign with a filter by today's rating, the old daily challenges by month, the old
// holiday levels by holiday, the newest first. The collection and the filter are remembered for the visit.
import { createMemo, createSignal, For, onMount, Show } from 'solid-js';
import { formatDate } from '../../crates/dates';
import { now } from '../../shared/holiday';
import { TierSign } from '../../shared/hub/LevelCard';
import { LevelTile } from '../../shared/hub/LevelTile';
import type { Hub, HubView, LevelTier, View } from '../../shared/hub/game';
import { t as hubText } from '../../shared/hub/strings';
import { Icon } from '../../shared/Icon';
import { layout } from '../../shared/layout';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { stepTo } from '../../shared/ui/Choice';
import { Loading, Skeleton } from '../../shared/ui/Loading';
import { Menu } from '../../shared/ui/Menu';
import { StateCard } from '../../shared/ui/StateCard';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { t as hiveText } from '../i18n';
import { legacyCampaign, legacyDaily, legacyHolidays, loadLegacyCampaign, refreshLegacy, type LegacyGroup, type LegacyLevel } from '../state/legacy';
import { lang, t } from './legacy-strings';
import './legacy.css';

const PICKS = ['all', 'easy', 'medium', 'hard', 'expert', 'master', 'extreme', 'unfair'] as const;
type Pick = (typeof PICKS)[number];
const GROUPS: LegacyGroup[] = ['campaign', 'daily', 'holiday'];
const GROUP_ICON: Record<LegacyGroup, string> = { campaign: 'hexagon', daily: 'calendar-days', holiday: 'party-popper' };
const kept = <T extends string>(key: string, among: readonly T[], or: T): T => { try { const v = sessionStorage.getItem(key) as T; return among.includes(v) ? v : or; } catch { return or; } };
const keep = (key: string, v: string) => { try { sessionStorage.setItem(key, v); } catch { /* storage unavailable */ } };
const fmt = (n: number) => n.toLocaleString(lang);
const tierOf = (p: Pick): LevelTier => ({ tier: Math.min(5, PICKS.indexOf(p)), name: hiveText(`label.${p}`), mark: p === 'extreme' || p === 'unfair' ? p : undefined });

type Part = { title: string; levels: LegacyLevel[] };
/** The old daily challenges by month, the newest first; the year only when it is not this one. */
export function byMonth(daily: LegacyLevel[], year = now().getFullYear()): Part[] {
  const parts = new Map<string, LegacyLevel[]>();
  for (const l of [...daily].sort((a, b) => (a.date! < b.date! ? 1 : -1))) {
    const month = l.date!.slice(0, 7);
    parts.set(month, [...(parts.get(month) ?? []), l]);
  }
  return [...parts].map(([month, levels]) => ({ title: formatDate(`${month}-01`, { month: 'long', year: month.startsWith(`${year}-`) ? undefined : 'numeric' }), levels }));
}

/** The difficulties with how many levels each has; one is chosen. `done`: chosen by a tap, not by an arrow key passing by. */
function Difficulties(props: { picks: Pick[]; value: Pick; count: (p: Pick) => number; onPick: (p: Pick, done: boolean) => void }) {
  let box!: HTMLDivElement;
  const key = (e: KeyboardEvent, i: number) => {
    const to = stepTo(e.key, i, props.picks.length);
    if (to === null) return;
    e.preventDefault();
    props.onPick(props.picks[to], false);
    (box.children[to] as HTMLElement).focus();
  };
  return (
    <div class="ui-legacy-picks" role="radiogroup" aria-label={t('difficulty')} ref={box}>
      <For each={props.picks}>
        {(p, i) => (
          <button type="button" role="radio" aria-checked={props.value === p ? 'true' : 'false'} aria-label={`${p === 'all' ? t('all') : tierOf(p).name}, ${t(props.count(p) === 1 ? 'levels1' : 'levels', { n: fmt(props.count(p)) })}`} tabIndex={props.value === p ? 0 : -1} data-autofocus={props.value === p ? '' : undefined}
            onClick={() => props.onPick(p, true)} onKeyDown={(e) => key(e, i())}>
            <Show when={p !== 'all'} fallback={<span class="ui-legacy-all"><Icon name="layout-grid" class="ui-i" />{t('all')}</span>}><TierSign tier={tierOf(p)} /></Show>
            <span class="ui-legacy-count">{fmt(props.count(p))}</span>
          </button>
        )}
      </For>
    </div>
  );
}

function view(hub: Hub): View {
  const game = hub.game;
  const [failed, setFailed] = createSignal(false);
  const load = () => { setFailed(false); void loadLegacyCampaign().catch(() => setFailed(true)); };
  onMount(() => { load(); void refreshLegacy(); });

  const daily = createMemo(legacyDaily), holidays = createMemo(legacyHolidays);
  const all = (g: LegacyGroup): LegacyLevel[] => (g === 'campaign' ? legacyCampaign() : g === 'daily' ? daily() : holidays().flatMap((s) => s.levels));
  const groups = createMemo(() => GROUPS.filter((g) => g === 'campaign' || all(g).length));
  const [chosen, setChosen] = createSignal(kept('hive.legacy.group', GROUPS, 'campaign'));
  const group = () => (groups().includes(chosen()) ? chosen() : 'campaign');
  const choose = (g: LegacyGroup) => { setChosen(g); keep('hive.legacy.group', g); scrollTo(0, 0); };
  const solved = (list: LegacyLevel[]) => list.filter(game.done).length;
  const numbers = (g: LegacyGroup) => ({ n: fmt(solved(all(g))), total: fmt(all(g).length) });

  const counts = createMemo(() => {
    const out: Partial<Record<Pick, number>> = { all: legacyCampaign().length };
    for (const l of legacyCampaign()) out[l.label as Pick] = (out[l.label as Pick] ?? 0) + 1;
    return out;
  });
  const count = (p: Pick) => counts()[p] ?? 0;
  const picks = createMemo(() => PICKS.filter((p) => p === 'all' || count(p)));
  const [picked, setPicked] = createSignal(kept('hive.legacy.pick', PICKS, 'all'));
  const pick = () => (picks().includes(picked()) ? picked() : 'all');
  const filter = (p: Pick) => { setPicked(p); keep('hive.legacy.pick', p); scrollTo(0, 0); };
  const shown = createMemo(() => { const p = pick(); return p === 'all' ? legacyCampaign() : legacyCampaign().filter((l) => l.label === p); });
  const parts = createMemo<Part[]>(() => (group() === 'daily' ? byMonth(daily()) : [...holidays()].reverse().map((s) => ({ title: `${hiveText(`holiday.${s.holiday}`)} ${s.year}`, levels: s.levels }))));

  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const [menu, setMenu] = createSignal<{ what: 'groups' | 'filter'; at: HTMLElement } | null>(null);
  const toggle = (what: 'groups' | 'filter') => (e: MouseEvent) => { const at = e.currentTarget as HTMLElement; setMenu(menu() ? null : { what, at }); };
  const menuWidth = () => Math.min(366, innerWidth - 24);

  const Collections = (p: { onPick?: () => void }) => (
    <div class="ui-legacy-groups" role="group" aria-label={t('collections')}>
      <For each={groups()}>
        {(g) => (
          <button type="button" data-sfx="choose" aria-pressed={group() === g ? 'true' : 'false'} data-group={g} data-autofocus={group() === g ? '' : undefined} onClick={() => { p.onPick?.(); if (group() !== g) choose(g); }}>
            <Icon name={GROUP_ICON[g]} class="ui-i" />
            <span><strong>{t(g)}</strong><span>{all(g).length ? t('solved', numbers(g)) : ''}</span></span>
            <Icon name="chevron-right" class="ui-i" />
          </button>
        )}
      </For>
    </div>
  );
  const Picks = (p: { onPick?: () => void }) => <Difficulties picks={picks()} value={pick()} count={count} onPick={(x, done) => { if (x !== pick()) filter(x); if (done) p.onPick?.(); }} />;
  /** Where there is no room for both: a button for each. */
  const Bar = () => (
    <div class="ui-legacy-bar">
      <div class="ui-legacy-buttons">
        <Show when={groups().length > 1} fallback={<p class="ui-legacy-only"><strong>{t(group())}</strong><Show when={all(group()).length}><span>{t('of', numbers(group()))}</span></Show></p>}>
          <Button class="ui-legacy-choose" label={t('choose', { name: t(group()), ...numbers(group()) })} popup="dialog" expanded={menu()?.what === 'groups'} sfx={menu() ? 'close' : 'open'} onClick={toggle('groups')}>
            <strong>{t(group())}</strong><Show when={all(group()).length}><span>{t('of', numbers(group()))}</span></Show><Icon name="chevron-down" class="ui-i" />
          </Button>
        </Show>
        <Show when={group() === 'campaign' && count('all')}>
          <Button class={`ui-legacy-filter ${pick() === 'all' ? '' : 'ui-legacy-on'}`.trim()} icon="funnel" label={t(pick() === 'all' ? 'filter' : 'filterOn')} popup="dialog" expanded={menu()?.what === 'filter'} sfx={menu() ? 'close' : 'open'} onClick={toggle('filter')}>
            {t('filter')}<Show when={pick() !== 'all'}><i class="ui-legacy-dot" /></Show>
          </Button>
        </Show>
      </div>
      <Show when={group() === 'campaign' && pick() !== 'all'}>
        <p class="ui-legacy-set"><span>{tierOf(pick()).name} · {t(shown().length === 1 ? 'levels1' : 'levels', { n: fmt(shown().length) })}</span><button type="button" onClick={() => filter('all')}>{t('reset')}</button></p>
      </Show>
      <Show when={menu()}>
        {(m) => (
          <Menu anchor={m().at} role="dialog" label={t(m().what === 'groups' ? 'collections' : 'difficulty')} width={menuWidth()} onClose={() => setMenu(null)}>
            <Show when={m().what === 'groups'} fallback={<><h2 class="ui-legacy-title">{t('difficulty')}</h2><Picks onPick={() => setMenu(null)} /></>}><Collections onPick={() => setMenu(null)} /></Show>
          </Menu>
        )}
      </Show>
    </div>
  );
  const Tile = (p: { level: LegacyLevel }) => {
    const l = p.level, date = l.group === 'daily' ? formatDate(l.date!, { day: 'numeric', month: 'short' }) : undefined;
    return <LevelTile n={l.no} name={date ?? t('level', { n: l.no })} text={date} href={`/hive/legacy/${l.id}`} tier={game.tier(l)} badges={game.badges} result={game.result(l)} inPlay={game.inPlay?.(l)} />;
  };
  return {
    aside: () => (
      <Show when={wide()} fallback={<Bar />}>
        <Collections />
        <Show when={group() === 'campaign' && count('all')}><Card class="ui-legacy-card"><h2 class="ui-legacy-title">{t('difficulty')}</h2><Picks /></Card></Show>
      </Show>
    ),
    main: () => (
      <div class="ui-legacy">
        <Show when={wide()}><div class="ui-legacy-head"><h2>{t(group())}</h2><span>{group() === 'campaign' && pick() !== 'all' ? t('solved', { n: fmt(solved(shown())), total: fmt(shown().length) }) : t('open')}</span></div></Show>
        <Show when={group() === 'campaign'} fallback={
          <For each={parts()}>
            {(part) => (
              <section class="ui-legacy-part" classList={{ 'ui-legacy-dates': group() === 'daily' }}>
                <h2 class="ui-legacy-title">{part.title}<Show when={group() === 'holiday'}><span>{t('of', { n: solved(part.levels), total: part.levels.length })}</span></Show></h2>
                <div class="ui-levels"><For each={part.levels}>{(l) => <Tile level={l} />}</For></div>
              </section>
            )}
          </For>
        }>
          <p class="ui-legacy-intro">{t('intro')}</p>
          <Loading when={!legacyCampaign().length && !failed()} label={hubText('loading')} shapes={<Skeleton height={320} />}>
            <Show when={legacyCampaign().length} fallback={<StateCard mood="shocked" failed title={hubText('failed')} text={hubText('failedText')} action={{ name: hubText('again'), icon: 'rotate-ccw', onClick: load }} />}>
              <VirtualGrid class="ui-levels" items={shown()}>{(l) => <Tile level={l} />}</VirtualGrid>
            </Show>
          </Loading>
        </Show>
      </div>
    ),
  };
}

export const legacy: HubView = { id: 'legacy', name: t('legacy'), make: view };
