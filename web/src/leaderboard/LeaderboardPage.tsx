// The leaderboard: one board over all games and one per game. Only players who chose a username appear, and only
// under that name; the server never sends anything else about them.
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createResource, For, Match, Show, Switch } from 'solid-js';
import { signedIn, signInEnabled, username } from '../shared/account';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { usePageClass } from '../shared/page';

export type Entry = { rank: number; username: string; score: number; stars: number; badges: number; solved: number; me?: boolean };
export type Board = { game: string; levels: number; entries: Entry[]; me: Entry | null };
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
    'how.sokoban': 'Score per level of the campaign: 10 points per difficulty step for solving it (half if only solved with a tip), 5 per star and 10 for the Flawless badge.',
    'place.1': 'First place', 'place.2': 'Second place', 'place.3': 'Third place',
  },
  de: {
    title: 'Bestenliste', back: 'Spiele', overall: 'Gesamt', rank: 'Platz', player: 'Spieler', score: 'Punkte', stars: 'Sterne',
    badges: 'Abzeichen', solved: 'Gelöste Level', you: 'du', empty: 'Noch niemand steht in dieser Bestenliste.',
    failed: 'Die Bestenliste konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.', retry: 'Erneut versuchen',
    signIn: 'Melde dich an und wähle in den {settings} einen Benutzernamen, um hier zu erscheinen.',
    noUsername: 'Wähle in den {settings} einen Benutzernamen, um hier zu erscheinen. Ohne ihn wirst du nicht angezeigt.',
    notYet: 'Löse ein Level, um hier zu erscheinen.', settings: 'Einstellungen',
    'how.overall': 'Die Gesamtpunkte sind die Summe der Punkte aller Spiele.',
    'how.sokoban': 'Punkte je Level der Kampagne: 10 je Schwierigkeitsstufe fürs Lösen (die Hälfte, wenn nur mit Tipp gelöst), 5 je Stern und 10 für das Makellos-Abzeichen.',
    'place.1': 'Erster Platz', 'place.2': 'Zweiter Platz', 'place.3': 'Dritter Platz',
  },
});

const MEDALS = ['gold', 'silver', 'bronze'];
/** Boards with a word on how their score is made; a new game adds its own "how.<id>" text. */
const EXPLAINED = ['overall', 'sokoban'];

async function loadBoards(): Promise<Board[]> {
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

/** A sentence with a link to the settings in place of {settings}. */
function WithSettingsLink(props: { text: string }) {
  const [before, after] = props.text.split('{settings}');
  return <>{before}<A href="/settings">{t('settings')}</A>{after}</>;
}

function Row(props: { e: Entry }) {
  const medal = () => (props.e.rank <= 3 ? MEDALS[props.e.rank - 1] : undefined);
  return (
    <tr classList={{ gold: medal() === 'gold', silver: medal() === 'silver', bronze: medal() === 'bronze', me: !!props.e.me }}>
      <td class="rank">{props.e.rank}</td>
      <td class="player">
        <Show when={medal()}>
          <Icon name="trophy" class={`trophy ${medal()}`} label={t('place.' + props.e.rank)} />
        </Show>
        <span class="name">{props.e.username}</span>
        <Show when={props.e.me}><span class="you"> ({t('you')})</span></Show>
      </td>
      <td class="score">{props.e.score.toLocaleString(lang)}</td>
      <td class="num">{props.e.stars.toLocaleString(lang)}</td>
      <td class="num">{props.e.badges.toLocaleString(lang)}</td>
      <td class="num">{props.e.solved.toLocaleString(lang)}</td>
    </tr>
  );
}

export function LeaderboardPage() {
  usePageClass('leaderboard', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const [boards, { refetch }] = createResource(loadBoards);
  const [games] = createResource(loadGames);
  const tab = () => location.hash.slice(1) || 'overall';
  const board = () => boards()?.find((b) => b.game === tab()) ?? boards()?.[0];
  const gameOf = (id: string) => games()?.find((g) => g.id === id);
  const label = (id: string) => (id === 'overall' ? t('overall') : gameOf(id)?.i18n?.[lang]?.title ?? gameOf(id)?.title ?? id);
  const icon = (id: string) => (id === 'overall' ? 'trophy' : gameOf(id)?.icon ?? 'gamepad-2');
  const meBelow = () => {
    const b = board();
    return b?.me && !b.entries.some((e) => e.me) ? b.me : null;
  };

  return (
    <>
      <header>
        <A href="/" class="back" end><Icon name="arrow-left" /> <span>{t('back')}</span></A>
        <h1>{t('title')}</h1>
        <Show when={signInEnabled()} fallback={<span class="head-spacer" aria-hidden="true" />}>
          <span class="head-links">
            <A class="head-link" href="/settings" aria-label={t('settings')} title={t('settings')}><Icon name="settings" /></A>
          </span>
        </Show>
      </header>
      <main>
        <Show when={(boards()?.length ?? 0) > 1}>
          <nav class="tabs" role="tablist">
            <For each={boards()}>
              {(b) => (
                <button type="button" role="tab" aria-selected={board()?.game === b.game ? 'true' : 'false'}
                  onClick={() => navigate(b.game === 'overall' ? '/leaderboard' : `/leaderboard#${b.game}`, { replace: true, scroll: false })}>
                  <Icon name={icon(b.game)} /> <span class="tab-label">{label(b.game)}</span>
                </button>
              )}
            </For>
          </nav>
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
              <div class="panel lb-panel">
                <Show when={b().entries.length} fallback={<p class="lb-empty muted">{t('empty')}</p>}>
                  <table class="lb-table">
                    <thead>
                      <tr>
                        <th scope="col" class="rank" aria-label={t('rank')}>#</th>
                        <th scope="col" class="player">{t('player')}</th>
                        <th scope="col" class="score">{t('score')}</th>
                        <th scope="col" class="num" title={t('stars')}><Icon name="star" class="i star-icon" label={t('stars')} /></th>
                        <th scope="col" class="num" title={t('badges')}><Icon name="badge-check" class="i badge-icon" label={t('badges')} /></th>
                        <th scope="col" class="num" title={t('solved')}>
                          <Icon name="circle-check" class="i solved-icon" label={t('solved')} />
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={b().entries}>{(e) => <Row e={e} />}</For>
                      <Show when={meBelow()}>
                        {(me) => (
                          <>
                            <tr class="gap" aria-hidden="true"><td colSpan={6}>⋯</td></tr>
                            <Row e={me()} />
                          </>
                        )}
                      </Show>
                    </tbody>
                  </table>
                </Show>
                <p class="lb-note muted small">
                  <Switch>
                    <Match when={!signedIn()}><WithSettingsLink text={t('signIn')} /></Match>
                    <Match when={!username()}><WithSettingsLink text={t('noUsername')} /></Match>
                    <Match when={!b().me}>{t('notYet')}</Match>
                  </Switch>
                </p>
                <Show when={EXPLAINED.includes(b().game)}><p class="lb-how muted small">{t('how.' + b().game)}</p></Show>
              </div>
            )}
          </Match>
        </Switch>
      </main>
    </>
  );
}
