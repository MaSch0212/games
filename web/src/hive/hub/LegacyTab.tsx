// Challenges, Legacy: the levels from before the difficulty was reworked (state/legacy.ts), all open. The old
// campaign as one grid in its old order, with a pick by today's rating; the old daily challenges by date; the old
// holiday levels by holiday. Which of the three shows, and the pick, are remembered for the visit.
import { A } from '@solidjs/router';
import { createMemo, createSignal, For, onMount, Show } from 'solid-js';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { formatDate } from '../../crates/dates';
import { t } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { legacyCampaign, legacyDaily, legacyHolidays, loadLegacyCampaign, refreshLegacy, type LegacyGroup, type LegacyLevel } from '../state/legacy';
import { progress } from '../state/progress';
import { save } from '../state/save';

const PICKS = ['all', 'easy', 'medium', 'hard', 'expert', 'master', 'extreme', 'unfair'] as const;
const kept = (key: string, among: readonly string[], or: string) => { try { const v = sessionStorage.getItem(key); return v && among.includes(v) ? v : or; } catch { return or; } };
const keep = (key: string, v: string) => { try { sessionStorage.setItem(key, v); } catch { /* storage unavailable */ } };

function Tile(props: { level: LegacyLevel; text: string; small?: boolean }) {
  const l = props.level;
  return (
    <A class="lvl" classList={{ done: save.isDone(l), 'in-play': progress.inProgress(l.id), 'lvl-date': !!props.small }} data-tier={l.tier}
      data-mark={l.unfair ? 'unfair' : l.extreme ? 'extreme' : undefined} href={`/hive/legacy/${l.id}`} title={t('label.' + l.label)}>
      <span>{props.text}</span>
      <span class="stars"><Stars n={save.starsOf(l)} assisted={save.assisted(l.id)} /></span>
      <span class="pips"><Pips tier={l.tier} mark={l.label} /></span>
      <Badges flawless={save.flawless(l.id)} swift={save.swift(l.id)} />
      <Show when={save.assisted(l.id)}><TipMark /></Show>
    </A>
  );
}

export function LegacyTab() {
  onMount(() => { void loadLegacyCampaign().catch(() => {}); void refreshLegacy(); });
  const daily = createMemo(legacyDaily), holidays = createMemo(legacyHolidays);
  const groups = (): LegacyGroup[] => ['campaign', ...(daily().length ? ['daily' as const] : []), ...(holidays().length ? ['holiday' as const] : [])];
  const [chosen, setChosen] = createSignal(kept('hive.legacy.group', ['campaign', 'daily', 'holiday'], 'campaign') as LegacyGroup);
  const group = () => (groups().includes(chosen()) ? chosen() : 'campaign');
  const [pick, setPick] = createSignal(kept('hive.legacy.pick', PICKS, 'all'));
  const count = (p: string) => legacyCampaign().filter((l) => p === 'all' || l.label === p).length;
  const shown = createMemo(() => legacyCampaign().filter((l) => pick() === 'all' || l.label === pick()));
  const won = (list: LegacyLevel[]) => list.filter((l) => save.isDone(l)).length;
  const all = (g: LegacyGroup) => (g === 'campaign' ? legacyCampaign() : g === 'daily' ? daily() : holidays().flatMap((s) => s.levels));
  return (
    <>
      <p class="muted small">{t('legacyIntro')}</p>
      <Show when={groups().length > 1}>
        <div class="seg legacy-groups" role="radiogroup" aria-label={t('viewLegacy')}>
          <For each={groups()}>
            {(g) => (
              <button type="button" role="radio" aria-checked={group() === g ? 'true' : 'false'} onClick={() => { setChosen(g); keep('hive.legacy.group', g); }}>
                {t('legacy.' + g)} <span class="muted">{won(all(g))} / {all(g).length}</span>
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={group() === 'campaign'}>
        <div class="legacy-picks" role="radiogroup" aria-label={t('legacyPick')}>
          <For each={PICKS.filter((p) => p === 'all' || count(p) > 0)}>
            {(p) => (
              <button type="button" class="chip" role="radio" aria-checked={pick() === p ? 'true' : 'false'} data-tier={p === 'all' ? undefined : Math.min(5, PICKS.indexOf(p))}
                data-mark={p === 'extreme' || p === 'unfair' ? p : undefined} onClick={() => { setPick(p); keep('hive.legacy.pick', p); }}>
                {p === 'all' ? t('legacyAll') : t('label.' + p)} <span class="muted">{count(p)}</span>
              </button>
            )}
          </For>
        </div>
        <p class="muted small center">{t('legacyWon', { n: won(shown()), total: shown().length })}</p>
        <VirtualGrid id="legacy-list" class="level-grid" items={shown()}>{(l) => <Tile level={l} text={String(l.no)} />}</VirtualGrid>
      </Show>
      <Show when={group() === 'daily'}>
        <div class="level-grid">
          <For each={daily()}>{(l) => <Tile level={l} text={formatDate(l.date!, { day: 'numeric', month: 'numeric' })} small />}</For>
        </div>
      </Show>
      <Show when={group() === 'holiday'}>
        <For each={holidays()}>
          {(s) => (
            <section class="legacy-holiday">
              <h2>{t('holiday.' + s.holiday)} {s.year} <span class="muted">{won(s.levels)} / {s.levels.length}</span></h2>
              <div class="level-grid"><For each={s.levels}>{(l) => <Tile level={l} text={String(l.no)} />}</For></div>
            </section>
          )}
        </For>
      </Show>
    </>
  );
}
