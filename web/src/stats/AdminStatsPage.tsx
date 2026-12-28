// The statistics of all players, for admins only (users.admin; the server refuses everyone else): how many play, how
// many come back, how long each game is played, and how the levels, challenges, ratings and the rest are used. A
// "player" here is a device (a browser or installed app), signed in or not; accounts are counted apart.
import { createResource, For, Match, Show, Switch } from 'solid-js';
import { createI18n, dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { usePageClass } from '../shared/page';
import { BackButton } from '../shared/page/BackButton';
import { Bars, Columns, Legend, Table, Tile } from './charts';
import { duration, hours, percent, shortDay } from './format';
import { gameName } from './mine';
import './admin.css';

type Rate = { eligible: number; returned: number };
type Retention = { d1: Rate; d7: Rate; d30: Rate; back: Rate };
type Game = {
  id: string; seconds: number; seconds7: number; seconds30: number; devices: number; devices7: number; devices30: number; deviceDays: number;
  retention: Retention; players: number; results: Record<string, number>; assisted: number; recent: number; funnel: number[];
  daily: { day: string; solved: number; onTime: number }[]; ratings: number; ratingAvg: number; built: number; shared: number;
};
export type Report = {
  generated: string; today: string;
  overview: {
    devices: number; devicesNew7: number; devicesNew30: number; active1: number; active7: number; active30: number;
    accounts: number; accountsNew7: number; accountsNew30: number; usernames: number; accountsActive7: number; accountsActive30: number;
    seconds: number; seconds7: number; seconds30: number; retention: Retention; ratings: number; ratingAvg: number;
    built: number; shared: number; achievements: number;
  };
  games: Game[];
  days: { day: string; active: number; new: number; accounts: number; seconds: Record<string, number>; devices: Record<string, number> }[];
  months: { month: string; devices: number; seconds: Record<string, number> }[];
  cohorts: { week: string; weeks: number[] }[];
  sessions: { label: string; count: number }[];
  weekdays: { seconds: Record<string, number> }[];
  providers: Record<string, number>;
  versions: { version: string; firstStarted: string }[];
  achievements: { id: string; tier: number; holders: number }[];
  lowRated: { id: string; game: string; collection: string; position: number; votes: number; avg: number }[];
  modes: { game: string; mode: string; players: number; players7: number; days: number }[];
};

const { lang, t } = createI18n({
  en: {
    title: 'Statistics', back: 'Settings', loading: 'Counting…', refresh: 'Count again', generated: 'As of {when}',
    denied: 'This page is for admins only.', signedOut: 'Sign in with an admin account to see this page.', failed: 'The statistics could not be loaded.',
    players: 'Players', playersNote: 'A player is a device (a browser or installed app), signed in or not. Days are the players\u2019 own dates; "today" is in UTC.',
    activeToday: 'Played today', active7: 'Played in 7 days', active30: 'Played in 30 days', stickiness: 'Stickiness',
    stickinessNote: 'today\u2019s players of the last 30 days', everyone: 'Players so far', newIn7: '{n} new in 7 days', newIn30: '{n} in 30 days',
    accounts: 'Accounts', accountsNote: '{n} with a username · {a} played in 30 days', hoursTotal: 'Time played', hoursNote: '{a} in 7 days · {b} in 30 days',
    retention: 'Retention', retentionNote: 'Of the players who first played at least that many days ago: how many played again on exactly that day after their first.',
    d1: 'Day 1', d7: 'Day 7', d30: 'Day 30', cameBack: 'Came back at all', ofN: '{a} of {b}',
    perGame: 'Per game', game: 'Game', cohorts: 'Weekly cohorts', cohortsNote: 'Players by the week they first played (from Monday), and the share of them that played in each week after.',
    week: 'Week of', size: 'Players', wk: 'Wk {n}',
    activeDays: 'Players per day', newDays: 'New players per day', newAccounts: 'New accounts', timeDays: 'Time played per day',
    timeGames: 'Time per game', timeMonths: 'Time per month', total: 'Total', last7: '7 days', last30: '30 days', devices: 'Players', perDay: 'Per player and day',
    sessions: 'Time a player plays on a day', sessionsNote: 'Each player\u2019s days of the last 30, by the time played that day.', days: 'Days',
    weekdays: 'Time by day of the week', weekdaysNote: 'The last 12 weeks.', month: 'Month', day: 'Day',
    levels: 'Levels', results: '{n} results', resultsAccounts: 'Accounts with a result', campaign: 'Campaign', daily: 'Daily', holiday: 'Holiday', legacy: 'Legacy', community: 'Shared levels',
    assisted: 'Only with a tip', recent: 'New or better results in 7 days', ratings: 'Ratings', avgStars: '{n} stars on average',
    funnel: 'Campaign: accounts that solved each level', funnelNote: 'Level number along the bottom. The biggest drops:', level: 'Level',
    drop: 'Level {n}: {p} of those who solved the one before', dailyRows: 'The last 14 daily challenges', solved: 'Solved', onTime: 'On the day', later: 'Solved later',
    built: 'Own levels built', sharedN: '{n} shared', lowRated: 'Lowest rated levels', lowRatedNote: 'With at least 3 votes.', votes: 'Votes', stars: 'Stars',
    achievements: 'Achievements held most', tier: 'Tier', holders: 'Accounts', modes: 'Score modes', mode: 'Mode', playersEver: 'Accounts',
    players7: 'In 7 days', resultDays: 'Days with a result', providers: 'Sign-in providers', provider: 'Provider', count: 'Count',
    versions: 'App versions here', version: 'Version', firstStarted: 'First started', table: 'Show as a table', none: 'Nothing yet.',
    other: 'The rest', 'tier.1': 'Bronze', 'tier.2': 'Silver', 'tier.3': 'Gold',
    wd0: 'Mon', wd1: 'Tue', wd2: 'Wed', wd3: 'Thu', wd4: 'Fri', wd5: 'Sat', wd6: 'Sun',
  },
  de: {
    title: 'Statistik', back: 'Einstellungen', loading: 'Wird gezählt…', refresh: 'Neu zählen', generated: 'Stand {when}',
    denied: 'Diese Seite ist nur für Admins.', signedOut: 'Melde dich mit einem Admin-Konto an, um diese Seite zu sehen.', failed: 'Die Statistik konnte nicht geladen werden.',
    players: 'Spieler', playersNote: 'Ein Spieler ist ein Gerät (ein Browser oder die installierte App), angemeldet oder nicht. Tage sind die Daten der Spieler; „heute“ ist in UTC.',
    activeToday: 'Heute gespielt', active7: 'In 7 Tagen gespielt', active30: 'In 30 Tagen gespielt', stickiness: 'Bindung',
    stickinessNote: 'der Spieler der letzten 30 Tage heute da', everyone: 'Spieler bisher', newIn7: '{n} neu in 7 Tagen', newIn30: '{n} in 30 Tagen',
    accounts: 'Konten', accountsNote: '{n} mit Benutzernamen · {a} in 30 Tagen gespielt', hoursTotal: 'Gespielte Zeit', hoursNote: '{a} in 7 Tagen · {b} in 30 Tagen',
    retention: 'Wiederkehr', retentionNote: 'Von den Spielern, die zum ersten Mal vor mindestens so vielen Tagen gespielt haben: wie viele genau an diesem Tag nach dem ersten wieder gespielt haben.',
    d1: 'Tag 1', d7: 'Tag 7', d30: 'Tag 30', cameBack: 'Überhaupt wiedergekommen', ofN: '{a} von {b}',
    perGame: 'Pro Spiel', game: 'Spiel', cohorts: 'Wochen-Kohorten', cohortsNote: 'Spieler nach der Woche, in der sie zuerst gespielt haben (ab Montag), und der Anteil, der in jeder Woche danach gespielt hat.',
    week: 'Woche vom', size: 'Spieler', wk: 'W {n}',
    activeDays: 'Spieler pro Tag', newDays: 'Neue Spieler pro Tag', newAccounts: 'Neue Konten', timeDays: 'Gespielte Zeit pro Tag',
    timeGames: 'Zeit pro Spiel', timeMonths: 'Zeit pro Monat', total: 'Gesamt', last7: '7 Tage', last30: '30 Tage', devices: 'Spieler', perDay: 'Pro Spieler und Tag',
    sessions: 'Spielzeit eines Spielers an einem Tag', sessionsNote: 'Die Tage jedes Spielers der letzten 30, nach der an dem Tag gespielten Zeit.', days: 'Tage',
    weekdays: 'Zeit nach Wochentag', weekdaysNote: 'Die letzten 12 Wochen.', month: 'Monat', day: 'Tag',
    levels: 'Level', results: '{n} Ergebnisse', resultsAccounts: 'Konten mit einem Ergebnis', campaign: 'Kampagne', daily: 'Tagesaufgaben', holiday: 'Feiertage', legacy: 'Legacy', community: 'Geteilte Level',
    assisted: 'Nur mit Tipp', recent: 'Neue oder bessere Ergebnisse in 7 Tagen', ratings: 'Bewertungen', avgStars: 'im Schnitt {n} Sterne',
    funnel: 'Kampagne: Konten, die jedes Level gelöst haben', funnelNote: 'Unten die Levelnummer. Die größten Einbrüche:', level: 'Level',
    drop: 'Level {n}: {p} derer, die das vorige gelöst haben', dailyRows: 'Die letzten 14 Tagesaufgaben', solved: 'Gelöst', onTime: 'Am selben Tag', later: 'Später gelöst',
    built: 'Eigene Level gebaut', sharedN: '{n} geteilt', lowRated: 'Am schlechtesten bewertete Level', lowRatedNote: 'Mit mindestens 3 Stimmen.', votes: 'Stimmen', stars: 'Sterne',
    achievements: 'Die häufigsten Erfolge', tier: 'Stufe', holders: 'Konten', modes: 'Punkte-Modi', mode: 'Modus', playersEver: 'Konten',
    players7: 'In 7 Tagen', resultDays: 'Tage mit Ergebnis', providers: 'Anmeldedienste', provider: 'Dienst', count: 'Anzahl',
    versions: 'App-Versionen hier', version: 'Version', firstStarted: 'Zuerst gestartet', table: 'Als Tabelle zeigen', none: 'Noch nichts.',
    other: 'Der Rest', 'tier.1': 'Bronze', 'tier.2': 'Silber', 'tier.3': 'Gold',
    wd0: 'Mo', wd1: 'Di', wd2: 'Mi', wd3: 'Do', wd4: 'Fr', wd5: 'Sa', wd6: 'So',
  },
});

const KEYS = ['crates', 'bubbles', 'hive', 'jewels', 'escape', 'marbles', 'other'];
const fmt = (n: number) => n.toLocaleString(lang);
const h = (s: number) => hours(s, lang);
const pct = (a: number, b: number) => percent(a, b, lang);

class Denied extends Error {
  constructor(readonly status: number) { super(String(status)); }
}

async function load(): Promise<Report> {
  const res = await fetch('/api/admin/stats', { cache: 'no-store' });
  if (res.status === 401 || res.status === 403) throw new Denied(res.status);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** The levels after which the most players stop: the lowest share solving a level of those who solved the one before. */
export function drops(funnel: number[], min = 3, count = 3): { level: number; share: number }[] {
  const out = [];
  for (let i = 1; i < funnel.length; i++) if (funnel[i - 1] >= min) out.push({ level: i + 1, share: funnel[i] / funnel[i - 1] });
  return out.sort((a, b) => a.share - b.share).slice(0, count).filter((d) => d.share < 1);
}

function RateTile(props: { label: string; r: Rate }) {
  return <Tile label={props.label} value={pct(props.r.returned, props.r.eligible)} note={t('ofN', { a: fmt(props.r.returned), b: fmt(props.r.eligible) })} />;
}

/** The cohort table: one row per week, cells shaded by the share still playing. */
function Cohorts(props: { rows: Report['cohorts'] }) {
  const width = () => Math.max(1, ...props.rows.map((r) => r.weeks.length));
  return (
    <div class="st-scroll">
      <table class="st-cohorts">
        <thead>
          <tr><th scope="col">{t('week')}</th><th scope="col">{t('size')}</th>
            <For each={Array.from({ length: width() - 1 }, (_, i) => i + 1)}>{(k) => <th scope="col">{t('wk', { n: k })}</th>}</For></tr>
        </thead>
        <tbody>
          <For each={props.rows}>
            {(r) => (
              <tr>
                <th scope="row">{shortDay(r.week, lang)}</th>
                <td>{fmt(r.weeks[0] ?? 0)}</td>
                <For each={Array.from({ length: width() - 1 }, (_, i) => i + 1)}>
                  {(k) => {
                    const share = k < r.weeks.length && r.weeks[0] ? r.weeks[k] / r.weeks[0] : null;
                    return <td class="st-heat" style={share == null ? {} : { '--p': share }} title={share == null ? '' : t('ofN', { a: fmt(r.weeks[k]), b: fmt(r.weeks[0]) })}>
                      {share == null ? '' : pct(r.weeks[k], r.weeks[0])}
                    </td>;
                  }}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function GameSection(props: { g: Game }) {
  const g = () => props.g;
  const results = () => Object.values(g().results).reduce((a, b) => a + b, 0);
  return (
    <section class="st-panel" aria-labelledby={`game-${g().id}`}>
      <h2 id={`game-${g().id}`}><span class="st-swatch" data-series={g().id} aria-hidden="true" /> {gameName(g().id)}</h2>
      <div class="st-tiles">
        <Tile label={t('hoursTotal')} value={h(g().seconds)} note={t('hoursNote', { a: h(g().seconds7), b: h(g().seconds30) })} />
        <Tile label={t('devices')} value={fmt(g().devices)} note={`${fmt(g().devices7)} · ${t('last7')}`} />
        <Tile label={t('perDay')} value={duration(g().deviceDays ? g().seconds / g().deviceDays : 0, lang)} />
        <Tile label={t('d7')} value={pct(g().retention.d7.returned, g().retention.d7.eligible)} note={`${t('d1')}: ${pct(g().retention.d1.returned, g().retention.d1.eligible)}`} />
        <Tile label={t('resultsAccounts')} value={fmt(g().players)} note={t('results', { n: fmt(results()) })} />
        <Tile label={t('ratings')} value={fmt(g().ratings)} note={g().ratings ? t('avgStars', { n: g().ratingAvg.toLocaleString(lang, { maximumFractionDigits: 1 }) }) : undefined} />
      </div>
      <h3>{t('levels')}</h3>
      <Bars format={fmt} rows={['campaign', 'daily', 'holiday', ...(g().results.legacy ? ['legacy'] : []), 'community'].map((k) => ({ key: g().id, label: t(k), value: g().results[k] ?? 0 }))} />
      <p class="st-muted st-small">
        {t('assisted')}: {fmt(g().assisted)} ({pct(g().assisted, results())}) · {t('recent')}: {fmt(g().recent)} · {t('built')}: {fmt(g().built)} ({t('sharedN', { n: fmt(g().shared) })})
      </p>
      <Show when={g().funnel.some((n) => n > 0)}>
        <h3>{t('funnel')}</h3>
        <Columns label={t('funnel')} height={110} format={fmt} name={() => t('solved')}
          items={g().funnel.map((n, i) => ({ label: `${t('level')} ${i + 1}`, parts: [{ key: g().id, value: n }] }))} />
        <Show when={drops(g().funnel).length}>
          <p class="st-muted st-small">{t('funnelNote')}</p>
          <ul class="st-list">
            <For each={drops(g().funnel)}>{(d) => <li>{t('drop', { n: d.level, p: pct(d.share, 1) })}</li>}</For>
          </ul>
        </Show>
        <Table summary={t('table')} head={[t('level'), t('solved')]} rows={g().funnel.map((n, i) => [i + 1, fmt(n)])} />
      </Show>
      <Show when={g().daily.length}>
        <h3>{t('dailyRows')}</h3>
        <Legend keys={[g().id, 'late']} name={(k) => (k === 'late' ? t('later') : t('onTime'))} />
        <Columns label={t('dailyRows')} height={90} ticks={7} format={fmt} name={(k) => (k === 'late' ? t('later') : t('onTime'))}
          items={g().daily.map((d) => ({ label: shortDay(d.day, lang), parts: [{ key: g().id, value: d.onTime }, { key: 'late', value: d.solved - d.onTime }] }))} />
        <Table summary={t('table')} head={[t('day'), t('solved'), t('onTime')]} rows={g().daily.map((d) => [shortDay(d.day, lang), fmt(d.solved), fmt(d.onTime)])} />
      </Show>
    </section>
  );
}

function ReportView(props: { r: Report; reload: () => void }) {
  const r = () => props.r;
  const o = () => r().overview;
  const games = () => r().games.filter((g) => g.id !== 'other');
  const dayLabel = (d: string) => shortDay(d, lang);
  const timeFmt = (s: number) => duration(s, lang, true);
  return (
    <>
      <p class="st-generated st-muted st-small">
        {t('generated', { when: new Date(r().generated).toLocaleString(dateLang(lang)) })}{' '}
        <button type="button" onClick={props.reload}><Icon name="rotate-ccw" /> {t('refresh')}</button>
      </p>
      <section class="st-panel" aria-labelledby="players-title">
        <h2 id="players-title"><Icon name="users-round" /> {t('players')}</h2>
        <div class="st-tiles">
          <Tile label={t('activeToday')} value={fmt(o().active1)} />
          <Tile label={t('active7')} value={fmt(o().active7)} />
          <Tile label={t('active30')} value={fmt(o().active30)} />
          <Tile label={t('stickiness')} value={pct(o().active1, o().active30)} note={t('stickinessNote')} />
          <Tile label={t('everyone')} value={fmt(o().devices)} note={`${t('newIn7', { n: fmt(o().devicesNew7) })} · ${t('newIn30', { n: fmt(o().devicesNew30) })}`} />
          <Tile label={t('accounts')} value={fmt(o().accounts)} note={`${t('newIn7', { n: fmt(o().accountsNew7) })} · ${t('accountsNote', { n: fmt(o().usernames), a: fmt(o().accountsActive30) })}`} />
          <Tile label={t('hoursTotal')} value={h(o().seconds)} note={t('hoursNote', { a: h(o().seconds7), b: h(o().seconds30) })} />
        </div>
        <h3>{t('activeDays')}</h3>
        <Columns label={t('activeDays')} format={fmt} name={() => t('devices')}
          items={r().days.map((d) => ({ label: dayLabel(d.day), parts: [{ key: 'one', value: d.active }] }))} />
        <h3>{t('newDays')}</h3>
        <Columns label={t('newDays')} height={90} format={fmt} name={() => t('devices')}
          items={r().days.map((d) => ({ label: dayLabel(d.day), parts: [{ key: 'one', value: d.new }] }))} />
        <Table summary={t('table')} head={[t('day'), t('devices'), t('newDays'), t('newAccounts')]}
          rows={[...r().days].reverse().map((d) => [dayLabel(d.day), fmt(d.active), fmt(d.new), fmt(d.accounts)])} />
        <p class="st-muted st-small">{t('playersNote')}</p>
      </section>

      <section class="st-panel" aria-labelledby="retention-title">
        <h2 id="retention-title"><Icon name="rotate-ccw" /> {t('retention')}</h2>
        <div class="st-tiles">
          <RateTile label={t('d1')} r={o().retention.d1} />
          <RateTile label={t('d7')} r={o().retention.d7} />
          <RateTile label={t('d30')} r={o().retention.d30} />
          <RateTile label={t('cameBack')} r={o().retention.back} />
        </div>
        <p class="st-muted st-small">{t('retentionNote')}</p>
        <h3>{t('perGame')}</h3>
        <div class="st-scroll">
          <table class="st-plain">
            <thead><tr><th scope="col">{t('game')}</th><th scope="col">{t('d1')}</th><th scope="col">{t('d7')}</th><th scope="col">{t('d30')}</th><th scope="col">{t('cameBack')}</th></tr></thead>
            <tbody>
              <For each={games()}>
                {(g) => (
                  <tr>
                    <th scope="row"><span class="st-swatch" data-series={g.id} aria-hidden="true" />{gameName(g.id)}</th>
                    <For each={[g.retention.d1, g.retention.d7, g.retention.d30, g.retention.back]}>
                      {(x) => <td>{pct(x.returned, x.eligible)} <small class="st-muted">({fmt(x.returned)}/{fmt(x.eligible)})</small></td>}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <h3>{t('cohorts')}</h3>
        <Show when={r().cohorts.length} fallback={<p class="st-muted st-small">{t('none')}</p>}>
          <Cohorts rows={r().cohorts} />
        </Show>
        <p class="st-muted st-small">{t('cohortsNote')}</p>
      </section>

      <section class="st-panel" aria-labelledby="time-title">
        <h2 id="time-title"><Icon name="clock" /> {t('hoursTotal')}</h2>
        <h3>{t('timeGames')}</h3>
        <Bars format={h} rows={r().games.map((g) => ({ key: g.id, label: gameName(g.id), value: g.seconds }))} />
        <div class="st-scroll">
          <table class="st-plain">
            <thead><tr><th scope="col">{t('game')}</th><th scope="col">{t('total')}</th><th scope="col">{t('last7')}</th><th scope="col">{t('last30')}</th>
              <th scope="col">{t('devices')}</th><th scope="col">{t('perDay')}</th></tr></thead>
            <tbody>
              <For each={r().games}>
                {(g) => (
                  <tr>
                    <th scope="row"><span class="st-swatch" data-series={g.id} aria-hidden="true" />{gameName(g.id)}</th>
                    <td>{h(g.seconds)}</td><td>{h(g.seconds7)}</td><td>{h(g.seconds30)}</td>
                    <td>{fmt(g.devices)} <small class="st-muted">({fmt(g.devices30)})</small></td>
                    <td>{duration(g.deviceDays ? g.seconds / g.deviceDays : 0, lang)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <h3>{t('timeDays')}</h3>
        <Legend keys={KEYS} name={gameName} />
        <Columns label={t('timeDays')} format={timeFmt} name={gameName}
          items={r().days.map((d) => ({ label: dayLabel(d.day), parts: KEYS.map((k) => ({ key: k, value: d.seconds[k] ?? 0 })) }))} />
        <Table summary={t('table')} head={[t('day'), ...KEYS.map(gameName)]}
          rows={[...r().days].reverse().map((d) => [dayLabel(d.day), ...KEYS.map((k) => duration(d.seconds[k] ?? 0, lang))])} />
        <Show when={r().months.length > 1}>
          <h3>{t('timeMonths')}</h3>
          <Columns label={t('timeMonths')} height={120} ticks={1} format={timeFmt} name={gameName}
            items={r().months.map((m) => ({ label: shortDay(m.month + '-15', lang, { month: 'short', year: '2-digit' }), parts: KEYS.map((k) => ({ key: k, value: m.seconds[k] ?? 0 })) }))} />
          <Table summary={t('table')} head={[t('month'), t('devices'), ...KEYS.map(gameName)]}
            rows={[...r().months].reverse().map((m) => [m.month, fmt(m.devices), ...KEYS.map((k) => h(m.seconds[k] ?? 0))])} />
        </Show>
        <h3>{t('weekdays')}</h3>
        <Columns label={t('weekdays')} height={100} ticks={1} format={timeFmt} name={gameName}
          items={r().weekdays.map((w, i) => ({ label: t('wd' + i), parts: KEYS.map((k) => ({ key: k, value: w.seconds[k] ?? 0 })) }))} />
        <p class="st-muted st-small">{t('weekdaysNote')}</p>
        <h3>{t('sessions')}</h3>
        <Bars format={fmt} rows={r().sessions.map((b) => ({ label: b.label, value: b.count }))} />
        <p class="st-muted st-small">{t('sessionsNote')}</p>
      </section>

      <For each={games()}>{(g) => <GameSection g={g} />}</For>

      <section class="st-panel" aria-labelledby="more-title">
        <h2 id="more-title"><Icon name="layout-grid" /> {t('other')}</h2>
        <h3>{t('modes')}</h3>
        <Show when={r().modes.length} fallback={<p class="st-muted st-small">{t('none')}</p>}>
          <table class="st-plain">
            <thead><tr><th scope="col">{t('mode')}</th><th scope="col">{t('playersEver')}</th><th scope="col">{t('players7')}</th><th scope="col">{t('resultDays')}</th></tr></thead>
            <tbody><For each={r().modes}>{(m) => <tr><th scope="row">{gameName(m.game)} {m.mode}</th><td>{fmt(m.players)}</td><td>{fmt(m.players7)}</td><td>{fmt(m.days)}</td></tr>}</For></tbody>
          </table>
        </Show>
        <h3>{t('lowRated')}</h3>
        <Show when={r().lowRated.length} fallback={<p class="st-muted st-small">{t('none')}</p>}>
          <table class="st-plain">
            <thead><tr><th scope="col">{t('level')}</th><th scope="col">{t('stars')}</th><th scope="col">{t('votes')}</th></tr></thead>
            <tbody>
              <For each={r().lowRated}>
                {(l) => <tr><th scope="row">{gameName(l.game || 'other')} · {t(l.collection.replace(/^(bubbles|hive|jewels|escape|marbles)-/, ''))} {l.position + 1} <small class="st-muted">{l.id}</small></th>
                  <td>{l.avg.toLocaleString(lang, { maximumFractionDigits: 1 })}</td><td>{fmt(l.votes)}</td></tr>}
              </For>
            </tbody>
          </table>
          <p class="st-muted st-small">{t('lowRatedNote')}</p>
        </Show>
        <h3>{t('achievements')}</h3>
        <Show when={r().achievements.length} fallback={<p class="st-muted st-small">{t('none')}</p>}>
          <Bars format={fmt} rows={r().achievements.map((a) => ({ label: `${a.id} · ${t('tier.' + a.tier)}`, value: a.holders }))} />
        </Show>
        <h3>{t('providers')}</h3>
        <Show when={Object.keys(r().providers).length} fallback={<p class="st-muted st-small">{t('none')}</p>}>
          <Bars format={fmt} rows={Object.entries(r().providers).sort((a, b) => b[1] - a[1]).map(([p, n]) => ({ label: p, value: n }))} />
        </Show>
        <p class="st-muted st-small">{t('ratings')}: {fmt(o().ratings)} ({t('avgStars', { n: o().ratingAvg.toLocaleString(lang, { maximumFractionDigits: 1 }) })}) · {t('built')}: {fmt(o().built)} ({t('sharedN', { n: fmt(o().shared) })}) · {t('achievements')}: {fmt(o().achievements)}</p>
        <h3>{t('versions')}</h3>
        <table class="st-plain">
          <thead><tr><th scope="col">{t('version')}</th><th scope="col">{t('firstStarted')}</th></tr></thead>
          <tbody><For each={[...r().versions].reverse().slice(0, 10)}>{(v) => <tr><th scope="row">{v.version}</th><td>{new Date(v.firstStarted).toLocaleString(dateLang(lang))}</td></tr>}</For></tbody>
        </table>
      </section>
    </>
  );
}

export default function AdminStatsPage() {
  usePageClass('stats', t('title'));
  const [report, { refetch }] = createResource(load);
  return (
    <>
      <header class="st-head">
        <BackButton href="/settings" label={t('back')} />
        <h1>{t('title')}</h1>
      </header>
      <main>
        <Switch>
          <Match when={report.error instanceof Denied}>
            <p class="st-panel st-message">{(report.error as Denied).status === 401 ? t('signedOut') : t('denied')}</p>
          </Match>
          <Match when={report.error}>
            <p class="st-panel st-message">{t('failed')} <button type="button" onClick={() => refetch()}>{t('refresh')}</button></p>
          </Match>
          <Match when={report()}>{(r) => <ReportView r={r()} reload={() => refetch()} />}</Match>
          <Match when={report.loading}><p class="st-panel st-message st-muted">{t('loading')}</p></Match>
        </Switch>
      </main>
    </>
  );
}
