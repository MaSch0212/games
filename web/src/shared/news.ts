// What's new: announcements of the big changes (a new game, a new mode), shown once in a dialog after an update
// (shared/WhatsNew.tsx). Not the release notes: those list every change (the changesets, on GitHub's releases page,
// linked from the home page); an announcement is for what a player should not miss. Several unseen announcements
// show together, one card each, newest first. A first visit marks all of them as seen: a new player has everything new.
//
// To announce something: add an entry at the top of NEWS, with an id that is never used again and `after` the version in
// package.json now.

export type News = {
  /** never changes, never reused: the seen list keeps it */
  id: string;
  /**
   * The app's version when it was written (package.json): it comes out with the next one, and the card shows the day
   * that one first started on the server (shared/versions.ts); before that, or offline, no date.
   */
  after: string;
  /** an icon of web/public/icons.svg */
  icon: string;
  /** a picture above the text (16:9), e.g. a game's cover */
  image?: string;
  /** a page of the app to go to from the card, and its button */
  link?: { href: string; label: Record<Lang, string> };
  title: Record<Lang, string>;
  /** a line under the title */
  text: Record<Lang, string>;
  /** short points below it */
  points?: Record<Lang, string[]>;
};
export type Lang = 'en' | 'de';

export const NEWS: News[] = [
  {
    id: '2026-12-hive',
    after: '1.7.0',
    icon: 'hexagon',
    image: '/covers/hive.webp',
    link: { href: '/hive', label: { en: 'Play Hive', de: 'Hive spielen' } },
    title: { en: 'A new game: Hive', de: 'Ein neues Spiel: Hive' },
    text: {
      en: 'Uncover the honeycomb: every number tells how much honey lies around it, and you never have to guess. It is in beta: levels may still change.',
      de: 'Decke die Honigwabe auf: Jede Zahl verrät, wie viel Honig um sie liegt, und raten musst du nie. Es ist in der Beta: Level können sich noch ändern.',
    },
    points: {
      en: [
        '710 levels, with new kinds of clues that come one chapter at a time',
        'Combs of hexagons, octagons and blocks',
        'Daily challenges and holiday levels, with their own leaderboard',
        'Endless, and a workshop to build your own levels and share them',
      ],
      de: [
        '710 Level, mit neuen Arten von Hinweisen, die Kapitel für Kapitel dazukommen',
        'Waben aus Sechsecken, Achtecken und Blöcken',
        'Tägliche Herausforderungen und Feiertagslevel, mit eigener Bestenliste',
        'Endlos, und eine Werkstatt, um eigene Level zu bauen und zu teilen',
      ],
    },
  },
  {
    id: '2026-12-bubbles',
    after: '1.6.0',
    icon: 'bubbles',
    image: '/covers/bubbles.webp',
    link: { href: '/bubbles', label: { en: 'Play Bubbles', de: 'Bubbles spielen' } },
    title: { en: 'A new game: Bubbles', de: 'Ein neues Spiel: Bubbles' },
    text: {
      en: 'Shoot bubbles, match three of a colour and cut whole clusters loose. It is in beta: levels may still change.',
      de: 'Schieß Bubbles, verbinde drei einer Farbe und schneide ganze Trauben ab. Es ist in der Beta: Level können sich noch ändern.',
    },
    points: {
      en: [
        '2130 levels, with 14 special bubbles that come one chapter at a time',
        'Daily challenges and holiday levels, with their own leaderboard',
        'Endless, Zen and Rush',
        'A workshop to build your own levels and share them',
      ],
      de: [
        '2130 Level, mit 14 besonderen Bubbles, die Kapitel für Kapitel dazukommen',
        'Tägliche Herausforderungen und Feiertagslevel, mit eigener Bestenliste',
        'Endlos, Zen und Rush',
        'Eine Werkstatt, um eigene Level zu bauen und zu teilen',
      ],
    },
  },
];

const KEY = 'games.newsSeen';
/** Keys only a player who has used the app before has: their progress, or the first start's sound setup done. */
const RETURNING = ['games.sokoban.v2', 'games.bubbles.v2', 'games.hive.v1', 'games.account', 'games.theme', 'games.betaSeen'];

function read(): string[] | null {
  try {
    const v = localStorage.getItem(KEY);
    if (v == null) return null;
    const list: unknown = JSON.parse(v);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
function write(ids: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage unavailable: shown again next time */ }
}

/** Whether this browser has used the app before the news came (no seen list yet, but other data of the app). */
function returning(): boolean {
  try {
    return localStorage.getItem('games.soundSetup') === 'done' || RETURNING.some((k) => localStorage.getItem(k) != null);
  } catch { return false; }
}

/**
 * The announcements this browser has not seen, newest first. The first time it is asked: a new visitor's seen list is
 * every announcement there is (nothing to show); a player who used the app before gets an empty one (all of them).
 */
export function unseenNews(news: News[] = NEWS): News[] {
  let seen = read();
  if (seen == null) {
    seen = returning() ? [] : news.map((n) => n.id);
    write(seen);
  }
  return news.filter((n) => !seen.includes(n.id));
}

export function markNewsSeen(ids: string[]) {
  const seen = read() ?? [];
  write([...seen, ...ids.filter((id) => !seen.includes(id))]);
}
