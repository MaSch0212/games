// The achievements: an overview over all games (medals, recently earned, the ones over all games) and one tab per game
// with all of its achievements in sections. Each shows its tiers, how far the player is, and how many players hold
// each tier (when the server can tell).
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createMemo, createResource, For, onMount, Show } from 'solid-js';
import { fitTabs } from '../shared/fitTabs';
import { signedIn, signInEnabled } from '../shared/account';
import { BackLink, useBackState, useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { usePageClass } from '../shared/page';
import { testing } from '../crates/state/testing';
import { Medal } from './Medal';
import { achievements, type Def, type Medal as MedalKind } from './store';
import { fmtPercent, lang, t } from './strings';
import { loadStats, share, type Stats } from './sync';

type Game = { id: string; title: string; icon?: string; i18n?: Record<string, { title?: string }> };

async function loadGames(): Promise<Game[]> {
  try {
    const res = await fetch('/games.json');
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

const fmt = (n: number) => n.toLocaleString(lang);
const date = (ms: number) => new Date(ms).toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' });
const MEDALS: MedalKind[] = ['gold', 'silver', 'bronze'];

/** Earned medals per kind, over the given achievements. */
function medalCount(defs: Def[]) {
  const n: Record<MedalKind, number> = { gold: 0, silver: 0, bronze: 0 };
  let earned = 0, tiers = 0;
  for (const d of defs) {
    const k = achievements.earned(d.id);
    tiers += d.tiers.length;
    earned += k;
    for (let i = 0; i < k; i++) n[d.tiers[i].medal]++;
  }
  return { ...n, earned, tiers, done: defs.filter((d) => achievements.earned(d.id) > 0).length, total: defs.length };
}

function MedalCounts(props: { defs: Def[] }) {
  const c = createMemo(() => medalCount(props.defs));
  return (
    <span class="ach-counts">
      <For each={MEDALS}>
        {(m) => <span class={`ach-count ${m}`} title={t(m)}><i class="dot" aria-hidden="true" /> <b>{fmt(c()[m])}</b><span class="sr">{' ' + t(m)}</span></span>}
      </For>
    </span>
  );
}

function Bar(props: { value: number; label?: string }) {
  return (
    <span class="ach-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(props.value * 100)} aria-label={props.label}>
      <i style={{ width: `${Math.max(0, Math.min(1, props.value)) * 100}%` }} />
    </span>
  );
}

function Card(props: { def: Def; stats: Stats | null | undefined; i: number }) {
  const d = props.def;
  const n = () => achievements.earned(d.id);
  const secret = () => !!d.hidden && n() === 0 && !testing(); // testing mode shows them all
  const top = () => (n() > 0 ? d.tiers[n() - 1].medal : undefined);
  const next = () => d.tiers[n()];
  const value = () => achievements.value(d.id);
  const goal = () => (next() ?? d.tiers[d.tiers.length - 1]).goal;
  const at = () => achievements.earnedAt(d.id);
  return (
    <li class="ach-card" classList={{ earned: n() > 0, complete: n() >= d.tiers.length, secret: secret() }} data-medal={top() ?? 'none'}
      style={{ '--i': Math.min(props.i, 16) }} data-id={d.id}>
      <Medal medal={top()} icon={d.icon} secret={secret()} />
      <div class="body">
        <span class="line">
          <b class="name">{secret() ? t('hidden') : d.title()}</b>
          <Show when={!secret()}>
            <span class="state small">
              {next() ? t('progress', { n: fmt(Math.min(value(), goal())), goal: fmt(goal()) }) : t('done')}
            </span>
          </Show>
        </span>
        <span class="text small muted">{secret() ? t('hiddenText') : d.text(goal())}</span>
        <Show when={!secret() && next()}>
          <Bar value={value() / goal()} label={d.title()} />
        </Show>
        <Show when={!secret()}>
          <ol class="ach-tiers">
            <For each={d.tiers}>
              {(tier, i) => {
                const p = () => share(props.stats, d.game, d.id, i());
                return (
                  <li class="ach-tier" classList={{ got: i() < n() }} data-medal={tier.medal}
                    title={`${t(tier.medal)}: ${d.text(tier.goal)}\n${i() < n() ? t('earnedOn', { date: date(at()[i()]) }) : t('notYet')}`}>
                    <i class="dot" aria-hidden="true" />
                    <span class="goal">{fmt(tier.goal)}</span>
                    <Show when={p() != null}>
                      <span class="share" title={t('players', { p: fmtPercent(p()!) })}>{fmtPercent(p()!)}</span>
                    </Show>
                  </li>
                );
              }}
            </For>
          </ol>
        </Show>
      </div>
    </li>
  );
}

function Cards(props: { defs: Def[]; stats: Stats | null | undefined }) {
  return (
    <ul class="ach-cards">
      <For each={props.defs}>{(d, i) => <Card def={d} stats={props.stats} i={i()} />}</For>
    </ul>
  );
}

function Recent() {
  const recent = createMemo(() => {
    achievements.version();
    return achievements.defs()
      .flatMap((d) => achievements.earnedAt(d.id).map((at, tier) => ({ d, tier, at })))
      .sort((a, b) => b.at - a.at || b.tier - a.tier)
      .slice(0, 6);
  });
  return (
    <section class="ach-section">
      <h2>{t('recent')}</h2>
      <Show when={recent().length} fallback={<p class="muted small ach-none">{t('none')}</p>}>
        <ul class="ach-recent">
          <For each={recent()}>
            {(r) => (
              <li>
                <Medal medal={r.d.tiers[r.tier].medal} icon={r.d.icon} />
                <span class="text"><b>{r.d.title()}</b><span class="muted small">{t(r.d.tiers[r.tier].medal)} · {date(r.at)}</span></span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

function TestingPanel() {
  const sample = () => achievements.defs().find((d) => d.id === 'crates.steady-hands') ?? achievements.defs()[0];
  return (
    <div class="panel ach-testing">
      <p class="small"><Icon name="flask-conical" /> {t('testing')}</p>
      <div class="row">
        <button type="button" onClick={() => achievements.resetTest()}>{t('testReset')}</button>
        <button type="button" onClick={() => achievements.resetTest(true)}>{t('testClear')}</button>
        <button type="button" onClick={() => { const d = sample(); if (d) achievements.push({ def: d, tier: d.tiers.length - 1 }); }}>{t('testToast')}</button>
      </div>
    </div>
  );
}

export function AchievementsPage() {
  usePageClass('achievements', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const cameFrom = useCameFrom();
  const opened = useBackState();
  return (
    <>
      <header>
        <BackLink href="/" label={t('back')} />
        <h1>{t('title')}</h1>
        <span class="head-links">
          <A class="head-link" href="/settings" state={cameFrom()} aria-label={t('settings')} title={t('settings')}><Icon name="settings" /></A>
        </span>
      </header>
      <main>
        <AchievementsContent tab={location.hash.slice(1)} onTab={(id) => navigate(id === 'overview' ? '/achievements' : `/achievements#${id}`, { replace: true, scroll: false, state: opened() })} />
      </main>
    </>
  );
}

/** The achievements themselves: on their page, whose address holds the tab, and over a level. */
export function AchievementsContent(props: { tab: string; onTab: (id: string) => void }) {
  const [games] = createResource(loadGames);
  const [stats] = createResource(() => (signInEnabled() ? true : null), loadStats);
  onMount(() => void achievements.check());

  const sources = () => achievements.sources();
  const tabs = () => ['overview', ...sources().map((s) => s.game)];
  const tab = () => (tabs().includes(props.tab) ? props.tab : 'overview');
  const gameOf = (id: string) => games()?.find((g) => g.id === id);
  const label = (id: string) => (id === 'overview' ? t('overview') : gameOf(id)?.i18n?.[lang]?.title ?? gameOf(id)?.title ?? id);
  const icon = (id: string) => (id === 'overview' ? 'medal' : gameOf(id)?.icon ?? 'gamepad-2');
  const globalDefs = () => achievements.defs().filter((d) => d.game === 'global');
  const go = (id: string) => props.onTab(id);

  return (
    <>
        <nav class="tabs" role="tablist" ref={(el) => onMount(() => fitTabs(el))}>
          <For each={tabs()}>
            {(id) => (
              <button type="button" role="tab" aria-selected={tab() === id ? 'true' : 'false'} aria-label={label(id)} title={label(id)} onClick={() => go(id)}>
                <Icon name={icon(id)} /> <span class="tab-label">{label(id)}</span>
              </button>
            )}
          </For>
        </nav>
        <Show when={testing()}><TestingPanel /></Show>
        <Show when={tab()} keyed>
          {(id) => (
            <Show when={id !== 'overview' && sources().find((s) => s.game === id)} fallback={
              <div class="ach-overview">
                <div class="panel ach-summary">
                  <span class="big"><Icon name="medal" /></span>
                  <span class="text">
                    <b>{t('earnedOf', { n: fmt(medalCount(achievements.defs()).done), total: fmt(achievements.defs().length) })}</b>
                    <span class="muted small">{t('medalsOf', { n: fmt(medalCount(achievements.defs()).earned), total: fmt(medalCount(achievements.defs()).tiers) })}</span>
                  </span>
                  <MedalCounts defs={achievements.defs()} />
                </div>
                <ul class="ach-games">
                  <For each={sources()}>
                    {(s) => {
                      const c = () => medalCount(s.defs);
                      return (
                        <li>
                          <button type="button" class="ach-game" onClick={() => go(s.game)}>
                            <span class="icon"><Icon name={icon(s.game)} /></span>
                            <span class="text">
                              <b>{label(s.game)}</b>
                              <span class="muted small">{t('earnedOf', { n: fmt(c().done), total: fmt(c().total) })}</span>
                              <Bar value={c().tiers ? c().earned / c().tiers : 0} label={label(s.game)} />
                            </span>
                            <MedalCounts defs={s.defs} />
                            <Icon name="chevron-right" class="i go" />
                          </button>
                        </li>
                      );
                    }}
                  </For>
                </ul>
                <Recent />
                <section class="ach-section">
                  <h2>{t('allGames')}</h2>
                  <Cards defs={globalDefs()} stats={stats()} />
                </section>
              </div>
            }>
              {(s) => (
                <div class="ach-game-tab">
                  <div class="panel ach-summary">
                    <span class="big"><Icon name={icon(s().game)} /></span>
                    <span class="text">
                      <b>{t('earnedOf', { n: fmt(medalCount(s().defs).done), total: fmt(s().defs.length) })}</b>
                      <span class="muted small">{t('medalsOf', { n: fmt(medalCount(s().defs).earned), total: fmt(medalCount(s().defs).tiers) })}</span>
                    </span>
                    <MedalCounts defs={s().defs} />
                  </div>
                  <For each={s().groups}>
                    {(g) => (
                      <Show when={s().defs.some((d) => d.group === g.id)}>
                        <section class="ach-section">
                          <h2>{g.title()} <span class="muted small">{fmt(medalCount(s().defs.filter((d) => d.group === g.id)).done)} / {fmt(s().defs.filter((d) => d.group === g.id).length)}</span></h2>
                          <Cards defs={s().defs.filter((d) => d.group === g.id)} stats={stats()} />
                        </section>
                      </Show>
                    )}
                  </For>
                </div>
              )}
            </Show>
          )}
        </Show>
        <Show when={signInEnabled()}>
          <p class="ach-note muted small">{signedIn() ? t('statsNote') : t('statsSignIn')}</p>
        </Show>
    </>
  );
}
