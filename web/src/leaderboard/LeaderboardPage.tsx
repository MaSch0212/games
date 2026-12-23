// The leaderboard: one board over all games, one per game and one per score-based mode (Bubbles Zen and Rush, apart
// from the overall one; their value is points or a time instead of a score from levels; and Hive's Legacy, the levels
// from before its difficulty was reworked, which adds into no other board). Only players who chose a username appear, and only
// under that name; the server never sends anything else about them.
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createResource, createSignal, For, Match, onCleanup, onMount, Show, Switch } from 'solid-js';
import { fitTabs } from '../shared/fitTabs';
import { signedIn, signInEnabled, username } from '../shared/account';
import { createI18n } from '../shared/i18n';
import { BackLink, useBackState, useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { usePageClass, type OpenOver } from '../shared/page';

export type Entry = { rank: number; username: string; score: number; stars: number; badges: number; solved: number; me?: boolean };
/**
 * A board of a score-based mode has mode and unit; score is then its value in that unit, the other stats are 0.
 * A board with a mode and no unit is one more board of levels of that game (Hive's Legacy).
 */
export type Board = { game: string; mode?: string; unit?: 'points' | 'ms'; levels: number; entries: Entry[]; me: Entry | null };
type Game = { id: string; title: string; icon?: string; i18n?: Record<string, { title?: string }> };

const { lang, t } = createI18n({
  en: {
    title: 'Leaderboard', back: 'Games', overall: 'Overall', rank: 'Rank', player: 'Player', score: 'Score', stars: 'Stars',
    badges: 'Badges', solved: 'Levels solved', you: 'you', empty: 'Nobody is on this leaderboard yet.',
    failed: 'The leaderboard could not be loaded. Check your connection and try again.', retry: 'Try again',
    signIn: 'Sign in and choose a username in the {settings} to appear here.',
    noUsername: 'Choose a username in the {settings} to appear here. Without one, you are not shown.',
    notYet: 'Solve a level to appear here.', settings: 'settings',
    'how.overall': 'The overall score adds up the scores of all games.',
    'how.crates': 'Score per level of the campaign and the holidays: 12 points per difficulty step for solving it (half if only solved with a tip), 6 per star and 12 for each badge (Flawless and Optimal). Daily challenges earn half of that, also when solved later.',
    'how.bubbles': 'Score per level of the campaign and the holidays: 4 points per difficulty step, 2 per star and 4 for each badge (Flawless and Optimal), a third of a Crates level. Daily challenges earn half of that, also when played later.',
    'how.hive': 'Score per level of the campaign and the holidays: 12 points per difficulty step for solving it (half if only solved with a tip), 6 per star and 12 for each badge (Flawless and Swift), as in Crates. Daily challenges earn half of that, also when solved later.',
    'place.1': 'First place', 'place.2': 'Second place', 'place.3': 'Third place', podium: 'The top three', rest: 'Everyone else',
    points: 'pts', yourPlace: 'You are in place {n}', leading: 'You lead the field. Defend your crown!',
    toNext: '{n} points to overtake {name}', keepGoing: 'Keep solving to climb up.',
    'mode.zen': 'Zen', 'mode.rush': 'Rush', 'mode.legacy': 'Legacy', 'mode.main': 'Levels', modes: 'Boards', toNextTime: '{n} more to overtake {name}', keepPlaying: 'Keep playing to climb up.',
    notYetMode: 'Play {mode} to appear here.',
    'how.bubbles-zen': 'Points from popped and cut-off bubbles in Zen mode, all runs together.',
    'how.bubbles-rush': 'The longest a player survived in Rush mode.',
    'how.hive-legacy': "The levels from before Hive's difficulty was reworked (Challenges, Legacy), scored like Hive's levels by today's rating; Extreme and Unfair count as Master. They add into no other board.",
  },
  de: {
    title: 'Bestenliste', back: 'Spiele', overall: 'Gesamt', rank: 'Platz', player: 'Spieler', score: 'Punkte', stars: 'Sterne',
    badges: 'Abzeichen', solved: 'Gelöste Level', you: 'du', empty: 'Noch niemand steht in dieser Bestenliste.',
    failed: 'Die Bestenliste konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.', retry: 'Erneut versuchen',
    signIn: 'Melde dich an und wähle in den {settings} einen Benutzernamen, um hier zu erscheinen.',
    noUsername: 'Wähle in den {settings} einen Benutzernamen, um hier zu erscheinen. Ohne ihn wirst du nicht angezeigt.',
    notYet: 'Löse ein Level, um hier zu erscheinen.', settings: 'Einstellungen',
    'how.overall': 'Die Gesamtpunkte sind die Summe der Punkte aller Spiele.',
    'how.crates': 'Punkte je Level der Kampagne und der Feiertage: 12 je Schwierigkeitsstufe fürs Lösen (die Hälfte, wenn nur mit Tipp gelöst), 6 je Stern und 12 je Abzeichen (Makellos und Optimal). Tagesaufgaben bringen die Hälfte davon, auch wenn sie später gelöst werden.',
    'how.bubbles': 'Punkte je Level der Kampagne und der Feiertage: 4 je Schwierigkeitsstufe, 2 je Stern und 4 je Abzeichen (Makellos und Optimal), ein Drittel eines Crates-Levels. Tagesaufgaben bringen die Hälfte davon, auch wenn sie später gespielt werden.',
    'how.hive': 'Punkte je Level der Kampagne und der Feiertage: 12 je Schwierigkeitsstufe fürs Lösen (die Hälfte, wenn nur mit Tipp gelöst), 6 je Stern und 12 je Abzeichen (Fehlerfrei und Flink), wie bei Crates. Tagesaufgaben bringen die Hälfte davon, auch wenn sie später gelöst werden.',
    'place.1': 'Erster Platz', 'place.2': 'Zweiter Platz', 'place.3': 'Dritter Platz', podium: 'Die besten drei', rest: 'Alle anderen',
    points: 'Pkt.', yourPlace: 'Du bist auf Platz {n}', leading: 'Du führst das Feld an. Verteidige deine Krone!',
    toNext: 'Noch {n} Punkte bis zu {name}', keepGoing: 'Löse weiter Level, um aufzusteigen.',
    'mode.zen': 'Zen', 'mode.rush': 'Rush', 'mode.legacy': 'Legacy', 'mode.main': 'Level', modes: 'Bestenlisten', toNextTime: 'Noch {n} bis zu {name}', keepPlaying: 'Spiel weiter, um aufzusteigen.',
    notYetMode: 'Spiele {mode}, um hier zu erscheinen.',
    'how.bubbles-zen': 'Punkte aus geplatzten und abgeschnittenen Blasen im Zen-Modus, alle Runden zusammen.',
    'how.bubbles-rush': 'Die längste Zeit, die ein Spieler im Rush-Modus überlebt hat.',
    'how.hive-legacy': 'Die Level aus der Zeit, bevor die Schwierigkeit von Hive überarbeitet wurde (Herausforderungen, Legacy), gewertet wie die Level von Hive nach heutiger Bewertung; Extrem und Unfair zählen als Meister. Sie fließen in keine andere Bestenliste ein.',
  },
});

const MEDALS = ['gold', 'silver', 'bronze'];
/** Boards with a word on how their score is made; a new game adds its own "how.<id>" text. */
const EXPLAINED = ['overall', 'crates', 'bubbles', 'hive', 'bubbles-zen', 'bubbles-rush', 'hive-legacy'];

const medal = (rank: number) => (rank <= 3 ? MEDALS[rank - 1] : undefined);
const fmt = (n: number) => n.toLocaleString(lang);
/** A time in milliseconds as m:ss, or h:mm:ss from an hour on. */
export const fmtTime = (ms: number) => {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
/** The id of a board: the game, or "<game>-<mode>" for a score-based mode; also the page's hash. */
const keyOf = (b: Board) => (b.mode ? `${b.game}-${b.mode}` : b.game);
const timed = (b: Board) => b.unit === 'ms';
/** A score-based mode's board (Zen, Rush): one value per player, no stars, badges or levels. */
const scored = (b: Board) => !!b.unit;
/** A board's value as shown: a time, or a number. */
const show = (b: Board, n: number) => (timed(b) ? fmtTime(n) : fmt(n));

export async function loadBoards(): Promise<Board[]> {
  const res = await fetch('/api/leaderboard', { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const body = await res.json();
  if (!Array.isArray(body?.boards)) throw new Error('invalid answer');
  return body.boards;
}

async function loadGames(): Promise<Game[]> {
  try {
    const res = await fetch('/games.json');
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

const calm = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts up to the number once, unless the player asked for less motion. */
function CountUp(props: { to: number; delay?: number; format?: (n: number) => string }) {
  const [shown, setShown] = createSignal(calm() ? props.to : 0);
  if (!calm()) {
    const start = performance.now() + (props.delay ?? 0);
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / 1100));
      setShown(Math.round(props.to * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    onCleanup(() => cancelAnimationFrame(frame));
  }
  return <>{(props.format ?? fmt)(shown())}</>;
}

/** A round badge with the name's first letter, in a colour of its own. */
export function Avatar(props: { name: string; big?: boolean }) {
  const hue = () => [...props.name.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 360, 7);
  return (
    <span class="lb-avatar" classList={{ big: !!props.big }} style={{ '--hue': hue() }} aria-hidden="true">
      {[...props.name][0]?.toUpperCase()}
    </span>
  );
}

/** A sentence with a link to the settings in place of {settings}. */
function WithSettingsLink(props: { text: string; over?: OpenOver }) {
  const [before, after] = props.text.split('{settings}');
  const cameFrom = useCameFrom();
  return <>{before}<Show when={props.over} fallback={<A href="/settings" state={cameFrom()}>{t('settings')}</A>}>{(over) => <button type="button" class="linklike" onClick={() => over()('settings')}>{t('settings')}</button>}</Show>{after}</>;
}

function Stats(props: { e: Entry }) {
  return (
    <span class="lb-stats">
      <span title={t('stars')}><Icon name="star" class="i star-icon" label={t('stars')} /> {fmt(props.e.stars)}</span>
      <span title={t('badges')}><Icon name="badge-check" class="i badge-icon" label={t('badges')} /> {fmt(props.e.badges)}</span>
      <span title={t('solved')}><Icon name="circle-check" class="i solved-icon" label={t('solved')} /> {fmt(props.e.solved)}</span>
    </span>
  );
}

/** A board's value, counting up, with "pts" for points. */
function Value(props: { b: Board; n: number; delay?: number }) {
  return (
    <span class="score">
      <CountUp to={props.n} delay={props.delay} format={(n) => show(props.b, n)} />
      <Show when={!timed(props.b)}> <small>{t('points')}</small></Show>
    </span>
  );
}

/** The first three on steps: second left, first in the middle, third right. */
function Podium(props: { b: Board; top: Entry[] }) {
  const order = [1, 0, 2];
  return (
    <ol class="lb-podium" aria-label={t('podium')}>
      <For each={order}>
        {(i) => (
          <Show when={props.top[i]} fallback={<li class={`step place-${i + 1} empty`} aria-hidden="true"><div class="block"><span class="num">{i + 1}</span></div></li>}>
            {(e) => (
              <li class={`step place-${i + 1} ${medal(e().rank) ?? ''}`} classList={{ me: !!e().me }} style={{ '--i': order.indexOf(i) }}
                aria-label={`${t('place.' + e().rank)}: ${e().username}`}>
                <div class="who">
                  <Show when={e().rank === 1}><Icon name="crown" class="crown" /></Show>
                  <Avatar name={e().username} big />
                  <span class="name">{e().username}<Show when={e().me}> <span class="you">({t('you')})</span></Show></span>
                  <Value b={props.b} n={e().score} delay={400} />
                  <Show when={!scored(props.b)}><Stats e={e()} /></Show>
                </div>
                <div class="block"><span class="num">{e().rank}</span></div>
              </li>
            )}
          </Show>
        )}
      </For>
    </ol>
  );
}

function Row(props: { b: Board; e: Entry; leader: number; i: number }) {
  return (
    <li class="lb-row" classList={{ me: !!props.e.me }} style={{ '--i': Math.min(props.i, 12) }}>
      <span class="rank">{props.e.rank}</span>
      <Avatar name={props.e.username} />
      <span class="body">
        <span class="line">
          <span class="name">{props.e.username}<Show when={props.e.me}> <span class="you">({t('you')})</span></Show></span>
          <span class="score">{show(props.b, props.e.score)}</span>
        </span>
        <span class="bar" aria-hidden="true"><i style={{ width: `${props.leader ? Math.max(2, (props.e.score / props.leader) * 100) : 0}%` }} /></span>
        <Show when={!scored(props.b)}><Stats e={props.e} /></Show>
      </span>
    </li>
  );
}

/** Where the player stands, and how far it is to the next place. */
function MyPlace(props: { b: Board }) {
  const above = () => {
    const me = props.b.me;
    if (!me) return undefined;
    return [...props.b.entries].reverse().find((e) => e.score > me.score);
  };
  return (
    <Show when={props.b.me}>
      {(me) => (
        <div class={`lb-mine ${medal(me().rank) ?? ''}`}>
          <span class="big-rank">#{me().rank}</span>
          <span class="text">
            <b>{t('yourPlace', { n: me().rank })}</b>
            <span class="muted small">
              {me().rank === 1
                ? t('leading')
                : above()
                  ? t(timed(props.b) ? 'toNextTime' : 'toNext', { n: show(props.b, above()!.score - me().score), name: above()!.username })
                  : t(scored(props.b) ? 'keepPlaying' : 'keepGoing')}
            </span>
          </span>
          <Value b={props.b} n={me().score} />
        </div>
      )}
    </Show>
  );
}

export function LeaderboardPage() {
  usePageClass('leaderboard', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const cameFrom = useCameFrom();
  const opened = useBackState();
  return (
    <>
      <header>
        <BackLink href="/" label={t('back')} />
        <h1>{t('title')}</h1>
        <Show when={signInEnabled()} fallback={<span class="head-spacer" aria-hidden="true" />}>
          <span class="head-links">
            <A class="head-link" href="/settings" state={cameFrom()} aria-label={t('settings')} title={t('settings')}><Icon name="settings" /></A>
          </span>
        </Show>
      </header>
      <main>
        <LeaderboardContent tab={location.hash.slice(1)} onTab={(id) => navigate(id === 'overall' ? '/leaderboard' : `/leaderboard#${id}`, { replace: true, scroll: false, state: opened() })} />
      </main>
    </>
  );
}

/** The boards themselves: on their page, whose address holds the tab, and over a level. */
export function LeaderboardContent(props: { tab: string; onTab: (id: string) => void; over?: OpenOver }) {
  const [boards, { refetch }] = createResource(loadBoards);
  const [games] = createResource(loadGames);
  const tab = () => props.tab || 'overall';
  const board = () => boards()?.find((b) => keyOf(b) === tab()) ?? boards()?.[0];
  const gameOf = (id: string) => games()?.find((g) => g.id === id);
  const title = (id: string) => (id === 'overall' ? t('overall') : gameOf(id)?.i18n?.[lang]?.title ?? gameOf(id)?.title ?? id);
  const modeName = (b: Board) => (b.mode ? t('mode.' + b.mode) : '');
  const label = (b: Board) => (b.mode ? `${title(b.game)} ${modeName(b)}` : title(b.game));
  const icon = (id: string) => (id === 'overall' ? 'podium' : gameOf(id)?.icon ?? 'gamepad-2');
  // one tab per game; a game's score modes (Bubbles' Zen and Rush) are a switch below its tab
  const tabs = () => boards()?.filter((b, i, all) => all.findIndex((o) => o.game === b.game) === i) ?? [];
  const modesOf = (game: string) => boards()?.filter((b) => b.game === game) ?? [];
  const go = (b: Board) => props.onTab(keyOf(b));
  const meBelow = () => {
    const b = board();
    return b?.me && !b.entries.some((e) => e.me) ? b.me : null;
  };

  return (
    <>
        <Show when={tabs().length > 1}>
          <nav class="tabs" role="tablist" ref={(el) => onMount(() => fitTabs(el))}>
            <For each={tabs()}>
              {(b) => (
                <button type="button" role="tab" aria-selected={board()?.game === b.game ? 'true' : 'false'} aria-label={title(b.game)} title={title(b.game)} onClick={() => go(b)}>
                  <Icon name={icon(b.game)} /> <span class="tab-label">{title(b.game)}</span>
                </button>
              )}
            </For>
          </nav>
        </Show>
        <Show when={board() && modesOf(board()!.game).length > 1}>
          <div class="view-switch" role="group" aria-label={t('modes')}>
            <For each={modesOf(board()!.game)}>
              {(b) => (
                <button type="button" aria-pressed={board() && keyOf(board()!) === keyOf(b) ? 'true' : 'false'} onClick={() => go(b)}>
                  {t('mode.' + (b.mode ?? 'main'))}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Switch>
          <Match when={boards.error}>
            <div class="panel lb-message">
              <p role="alert">{t('failed')}</p>
              <button type="button" onClick={() => void refetch()}>{t('retry')}</button>
            </div>
          </Match>
          <Match when={board()}>
            {(b) => (
              <Show when={keyOf(b())} keyed>
                {(_) => (
                  <div class="lb-board">
                    <MyPlace b={b()} />
                    <Show when={b().entries.length} fallback={<div class="panel"><p class="lb-empty muted">{t('empty')}</p></div>}>
                      <Podium b={b()} top={b().entries.slice(0, 3)} />
                      <Show when={b().entries.length > 3 || meBelow()}>
                        <ol class="lb-list" aria-label={t('rest')}>
                          <For each={b().entries.slice(3)}>{(e, i) => <Row b={b()} e={e} leader={b().entries[0].score} i={i()} />}</For>
                          <Show when={meBelow()}>
                            {(me) => (
                              <>
                                <li class="lb-gap" aria-hidden="true">⋯</li>
                                <Row b={b()} e={me()} leader={b().entries[0].score} i={b().entries.length} />
                              </>
                            )}
                          </Show>
                        </ol>
                      </Show>
                    </Show>
                    <p class="lb-note muted small">
                      <Switch>
                        <Match when={!signedIn()}><WithSettingsLink text={t('signIn')} over={props.over} /></Match>
                        <Match when={!username()}><WithSettingsLink text={t('noUsername')} over={props.over} /></Match>
                        <Match when={!b().me}>{scored(b()) ? t('notYetMode', { mode: label(b()) }) : t('notYet')}</Match>
                      </Switch>
                    </p>
                    <Show when={EXPLAINED.includes(keyOf(b()))}><p class="lb-how muted small">{t('how.' + keyOf(b()))}</p></Show>
                  </div>
                )}
              </Show>
            )}
          </Match>
        </Switch>
    </>
  );
}
