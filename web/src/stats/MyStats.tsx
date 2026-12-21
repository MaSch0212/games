// The player's own statistics in the settings: time played per game, days played and the streak, the last two weeks,
// and per game the levels solved. Signed in, the server adds up every device of the account; signed out, only what
// this device played in the last weeks is known.
import { createResource, For, Show } from 'solid-js';
import { signedIn } from '../shared/account';
import { createI18n } from '../shared/i18n';
import { GAMES, localDay, playedHere, sendTime } from '../shared/playtime';
import { Bars, Columns, Table, Tile } from './charts';
import { daysBefore, duration, shortDay } from './format';

const { lang, t } = createI18n({
  en: {
    total: 'Time played', days: 'Days played', streak: 'Days in a row', best: 'best: {n}', since: 'since {date}',
    perGame: 'Time per game', recent: 'The last 14 days', levels: 'Levels', game: 'Game', time: 'Time',
    solved: 'Levels solved', daily: 'Daily challenges', onTime: '{n} on their day', flawless: 'Flawless', built: 'Own levels', shared: '{n} shared',
    table: 'Show as a table', day: 'Day', empty: 'Nothing played yet. Your time counts while you play.',
    local: 'On this device, the last {n} days. Sign in to see the time of all your devices and your levels here.',
    failed: 'Your statistics could not be loaded.', 'game.crates': 'Crates', 'game.bubbles': 'Bubbles', 'game.hive': 'Hive', 'game.other': 'Elsewhere in the app',
    note: 'Time counts while the app is open in front and you did something in the last few minutes.',
  },
  de: {
    total: 'Gespielte Zeit', days: 'Gespielte Tage', streak: 'Tage in Folge', best: 'Bestwert: {n}', since: 'seit {date}',
    perGame: 'Zeit pro Spiel', recent: 'Die letzten 14 Tage', levels: 'Level', game: 'Spiel', time: 'Zeit',
    solved: 'Gelöste Level', daily: 'Tagesaufgaben', onTime: '{n} am selben Tag', flawless: 'Makellos', built: 'Eigene Level', shared: '{n} geteilt',
    table: 'Als Tabelle zeigen', day: 'Tag', empty: 'Noch nichts gespielt. Deine Zeit zählt, während du spielst.',
    local: 'Auf diesem Gerät, die letzten {n} Tage. Melde dich an, um hier die Zeit all deiner Geräte und deine Level zu sehen.',
    failed: 'Deine Statistik konnte nicht geladen werden.', 'game.crates': 'Crates', 'game.bubbles': 'Bubbles', 'game.hive': 'Hive', 'game.other': 'Sonst in der App',
    note: 'Die Zeit zählt, während die App vorne offen ist und du in den letzten Minuten etwas getan hast.',
  },
});

export type MineGame = { id: string; seconds: number; days: number; solved: number; daily: number; onTime: number; flawless: number; built: number; shared: number };
export type Mine = {
  seconds: number; days: number; first: string; streak: number; bestStreak: number; achievements: number;
  games: MineGame[]; recent: { day: string; seconds: number }[];
};

const KEYS = [...GAMES, 'other'];
export const gameName = (id: string) => t('game.' + id);
const fmt = (n: number) => n.toLocaleString(lang);

/** What this device knows on its own, in the server's shape (no levels). */
export function localStats(today = localDay(new Date())): Mine {
  const days = playedHere();
  const games = new Map<string, MineGame>(KEYS.map((id) => [id, { id, seconds: 0, days: 0, solved: 0, daily: 0, onTime: 0, flawless: 0, built: 0, shared: 0 }]));
  const played = Object.keys(days).filter((d) => Object.values(days[d]).some((s) => s >= 1)).sort();
  let seconds = 0;
  for (const d of played) {
    for (const [g, s] of Object.entries(days[d])) {
      const v = games.get(g);
      if (!v || s < 1) continue;
      v.seconds += s;
      v.days++;
      seconds += s;
    }
  }
  let streak = 0;
  for (let back = played.includes(today) ? 0 : 1; played.includes(daysBefore(today, back)); back++) streak++;
  let best = 0, run = 0;
  for (let i = 0; i < played.length; i++) {
    run = i > 0 && daysBefore(played[i], 1) === played[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const recent = Array.from({ length: 14 }, (_, i) => {
    const day = daysBefore(today, 13 - i);
    return { day, seconds: Object.values(days[day] ?? {}).reduce((a, b) => a + b, 0) };
  });
  return { seconds, days: played.length, first: played[0] ?? '', streak, bestStreak: best, achievements: 0, games: [...games.values()], recent };
}

async function load(): Promise<Mine> {
  await sendTime(); // what this device played just now counts too
  const res = await fetch(`/api/account/stats?today=${localDay(new Date())}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function MyStats() {
  const [server] = createResource(() => signedIn() || null, load);
  const mine = () => (signedIn() ? server() : localStats());
  return (
    <div class="st-mine">
      <Show when={!(signedIn() && server.error)} fallback={<p class="error">{t('failed')}</p>}>
        <Show when={mine()}>
          {(m) => (
            <Show when={m().seconds > 0} fallback={<p class="muted small">{t('empty')}</p>}>
              <div class="st-tiles">
                <Tile label={t('total')} value={duration(m().seconds, lang)} note={m().first ? t('since', { date: shortDay(m().first, lang, { day: 'numeric', month: 'short', year: 'numeric' }) }) : undefined} />
                <Tile label={t('days')} value={fmt(m().days)} />
                <Tile label={t('streak')} value={fmt(m().streak)} note={t('best', { n: fmt(m().bestStreak) })} />
              </div>
              <h3>{t('perGame')}</h3>
              <Bars format={(s) => duration(s, lang)}
                rows={m().games.filter((g) => g.seconds > 0).map((g) => ({ key: g.id, label: gameName(g.id), value: g.seconds }))} />
              <h3>{t('recent')}</h3>
              <Columns label={t('recent')} height={90} ticks={7} format={(s) => duration(s, lang)} name={gameName}
                items={m().recent.map((d) => ({ label: shortDay(d.day, lang), parts: [{ key: 'one', value: d.seconds }] }))} />
              <Table summary={t('table')} head={[t('day'), t('time')]} rows={m().recent.map((d) => [shortDay(d.day, lang), duration(d.seconds, lang)])} />
              <Show when={signedIn() && m().games.some((g) => g.solved || g.daily || g.built)}>
                <h3>{t('levels')}</h3>
                <div class="st-game-rows">
                  <For each={m().games.filter((g) => g.id !== 'other' && (g.solved || g.daily || g.built))}>
                    {(g) => (
                      <div class="st-game-row">
                        <b><span class="st-swatch" data-series={g.id} aria-hidden="true" />{gameName(g.id)}</b>
                        <span>{t('solved')}: <b>{fmt(g.solved)}</b></span>
                        <span>{t('flawless')}: <b>{fmt(g.flawless)}</b></span>
                        <span>{t('daily')}: <b>{fmt(g.daily)}</b> <small class="muted">({t('onTime', { n: fmt(g.onTime) })})</small></span>
                        <Show when={g.built}><span>{t('built')}: <b>{fmt(g.built)}</b> <small class="muted">({t('shared', { n: fmt(g.shared) })})</small></span></Show>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
              <p class="muted small">{signedIn() ? t('note') : t('local', { n: 40 }) + ' ' + t('note')}</p>
            </Show>
          )}
        </Show>
      </Show>
    </div>
  );
}
