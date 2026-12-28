// What's new: announcements of the big changes (a new game, a new mode), shown once in a dialog after an update
// (shared/WhatsNew.tsx). Not the release notes: those list every change (the changesets, on GitHub's releases page,
// linked from the home page); an announcement is for what a player should not miss. Several unseen announcements
// show together, one card each, newest first. A first visit marks all of them as seen: a new player has everything new.
// An announcement can be for some players only (`when`, e.g. those who played a game before) and can offer a choice
// (`option`, a checkbox). One for everybody can have a line for some of them (`note`).
//
// To announce something: add an entry at the top of NEWS, with an id that is never used again and `after` the version in
// package.json now.

import { playedZen } from '../bubbles/state/zen-moved';
import { LEVELS as HIVE_LEVELS } from '../hive/levels';
import { save as hiveSave } from '../hive/state/save';
import { feedbackOn, openFeedback } from './feedback';

export type News = {
  /** never changes, never reused: the seen list keeps it */
  id: string;
  /**
   * The app's version when it was written (package.json): it comes out with the next one, and the card shows the day
   * that one first started on the server (shared/versions.ts); before that, or offline, no date.
   */
  after: string;
  /** an icon of web/src/shared/icons.svg: stands in the picture's place on a phone on its side when there is no picture */
  icon: string;
  /** a picture above the text (16:9), e.g. a game's cover */
  image?: string;
  /** in its place: the covers of these games fanned out over Pim, the last one in front (in the theme that is shown) */
  covers?: string[];
  /** in its place: a picture drawn for it; 'sound': Pim with headphones between notes (SoundPicture.tsx) */
  scene?: 'sound';
  /** a page of the app to go to from the card, or what its button opens (`run`), and the button (`icon`: another sign than the one for playing) */
  link?: { label: Record<Lang, string>; icon?: string } & ({ href: string; run?: undefined } | { run: () => void });
  title: Record<Lang, string>;
  /** a line under the title */
  text: Record<Lang, string>;
  /** The switches and sliders for sound effects and music, below the text: what they change holds at once, as in the settings. */
  sound?: boolean;
  /** short points below it */
  points?: Record<Lang, string[]>;
  /** A line of its own for some players only, set off in blue (`lead`: its first words, bold), e.g. where a thing they use has moved. */
  note?: { icon?: string; lead?: Record<Lang, string>; text: Record<Lang, string>; when: () => boolean };
  /**
   * Whom it is for: asked once, when the announcement first comes up on this browser. A player it is not for never
   * gets it, not later either.
   */
  when?: () => boolean;
  /** Not yet: it is neither shown nor seen as long as this is true (what it tells of is not there on this server). */
  waits?: () => boolean;
  /** A choice under the points, a checkbox: `apply` runs when the dialog is closed with it ticked. */
  option?: { label: Record<Lang, string>; hint?: Record<Lang, string>; checked: boolean; apply: () => void };
};
export type Lang = 'en' | 'de';

/** Whether Hive was played on this browser: a level opened (its first help seen) or won. */
function playedHive(): boolean {
  try {
    const s = JSON.parse(localStorage.getItem('games.hive.v1')!);
    return !!s && [s.best, s.assisted, s.seen].some((x) => x && Object.keys(x).length > 0);
  } catch { return false; }
}

/** Hive's campaign levels won on this browser: whether each is, in the order they are played. */
function hiveWon(): boolean[] {
  try {
    const s = JSON.parse(localStorage.getItem('games.hive.v1')!);
    return HIVE_LEVELS.map((l) => s?.best?.[l.id] != null || s?.assisted?.[l.id] != null);
  } catch { return []; }
}
/** Whether a level was won that has changed places: those after the introduction, but for the lessons (hive/core/campaign.js, mixed). */
const wonMoved = () => hiveWon().some((won, i) => won && HIVE_LEVELS[i]!.chapter === 'main' && !HIVE_LEVELS[i]!.lesson);
/** Whether a level not won yet comes before one that is. */
const hiveGaps = () => { const won = hiveWon(); return won.lastIndexOf(true) > won.indexOf(false) && won.includes(false); };

/** Whether Bubbles was played on this browser: a level opened (its first help seen) or won, or a run of Zen or Rush. */
function playedBubbles(): boolean {
  try {
    const s = JSON.parse(localStorage.getItem('games.bubbles.v2') ?? 'null'), modes = JSON.parse(localStorage.getItem('games.bubbles.arcade.v1') ?? 'null');
    return Object.keys(s?.best ?? {}).length > 0
      || (s?.seen ?? []).some((x: string) => x !== 'zen-moved') // (that one comes from the overview, not from playing)
      || [modes?.zen, modes?.rush].some((m) => m && (Object.keys(m.days ?? {}).length > 0 || m.best > 0 || !!m.board));
  } catch { return false; }
}

export const NEWS: News[] = [
  {
    id: '2026-12-feedback',
    after: '1.13.0',
    icon: 'megaphone',
    link: { run: () => openFeedback({ place: 'Home page' }), label: { en: 'Give feedback', de: 'Feedback geben' }, icon: 'megaphone' },
    title: { en: 'Tell us what you think', de: 'Sag uns deine Meinung' },
    text: {
      en: 'Is something broken, or have you been wishing for something for a while? You can now tell us right here in the app.',
      de: 'Ist etwas kaputt, oder wünschst du dir schon länger etwas? Das kannst du uns jetzt direkt hier in der App sagen.',
    },
    points: {
      en: ['No account needed: it takes one line', 'In a level, open More and tap the megaphone: we then see exactly the board you have in front of you', 'Your feedback is public on GitHub. In the settings you see what becomes of it'],
      de: ['Du brauchst kein Konto, und eine Zeile genügt', 'Tippe im Level unter „Mehr“ auf das Megafon: Dann sehen wir genau das Feld, das du vor dir hast', 'Dein Feedback steht öffentlich auf GitHub. In den Einstellungen siehst du, was daraus wird'],
    },
    waits: () => !feedbackOn(),
  },
  {
    id: '2026-12-marbles',
    after: '1.13.0',
    icon: 'circle-dot',
    image: '/covers/marbles.webp',
    link: { href: '/marbles', label: { en: 'Play Marbles', de: 'Marbles spielen' } },
    title: { en: 'A new game: Marbles', de: 'Ein neues Spiel: Marbles' },
    text: {
      en: 'Open the boxes in the right order, so every marble finds its tray and the belt never runs over. It is in beta: levels may still change.',
      de: 'Öffne die Kisten in der richtigen Reihenfolge, damit jede Murmel ihre Schale findet und das Band nie überläuft. Es ist in der Beta: Level können sich noch ändern.',
    },
    points: {
      en: [
        '710 levels, and 28 extras that join one by one: mystery boxes, locks, gates, frozen trays, a sleeping cat and more',
        'No clock: take your time, and undo as often as you like',
        'Daily challenges and holiday levels, with their own leaderboard',
        'Endless, and a workshop to build your own levels and share them',
      ],
      de: [
        '710 Level, und 28 Extras, die nach und nach dazukommen: Kisten mit geheimer Farbe, Schlösser, Tore, gefrorene Schalen, eine schlafende Katze und mehr',
        'Keine Uhr: Lass dir Zeit, und nimm Züge zurück, so oft du willst',
        'Tägliche Herausforderungen und Feiertagslevel, mit eigener Bestenliste',
        'Endlos, und eine Werkstatt, um eigene Level zu bauen und zu teilen',
      ],
    },
  },
  {
    id: '2026-12-hive-order',
    after: '1.12.3',
    icon: 'hexagon',
    title: { en: 'Hive: more variety from level to level', de: 'Hive: mehr Abwechslung von Level zu Level' },
    text: {
      en: 'Difficulty and board size used to come round again every 30 levels, so we mixed up the order. Some levels have a new number now. All your results are still there.',
      de: 'Schwierigkeit und Größe haben sich alle 30 Level wiederholt, deshalb haben wir die Reihenfolge gemischt. Manche Level haben jetzt eine neue Nummer. Deine Ergebnisse sind alle noch da.',
    },
    note: {
      lead: { en: 'You have a few gaps now.', de: 'Du hast jetzt ein paar Lücken.' },
      text: { en: 'Some levels you haven’t solved yet moved in front of your last one. They come up first.', de: 'Ein paar Level, die du noch nicht gelöst hast, liegen jetzt vor deinem letzten. Sie kommen zuerst dran.' },
      when: hiveGaps,
    },
    when: wonMoved,
  },
  {
    id: '2026-12-new-sound',
    after: '1.12.0',
    icon: 'music',
    scene: 'sound',
    title: { en: 'New music and new sounds', de: 'Neue Musik und neue Sounds' },
    text: {
      en: 'Every game has its own calm music now, and all sounds are new: wood in Crates, drops in Bubbles, glass in Jewels. Turn on what you would like to hear.',
      de: 'Jedes Spiel hat jetzt seine eigene ruhige Musik, und alle Sounds sind neu: Holz in Crates, Tropfen in Bubbles, Glas in Jewels. Schalte ein, was du hören möchtest.',
    },
    sound: true,
  },
  {
    id: '2026-12-my-games',
    after: '1.11.1',
    icon: 'star',
    covers: ['hive', 'bubbles', 'crates'],
    link: { href: '/#edit', label: { en: 'Choose your games', de: 'Spiele auswählen' }, icon: 'pencil' },
    title: { en: 'Your games, your order', de: 'Deine Spiele, deine Reihenfolge' },
    text: {
      en: 'Tap Edit on the home page to put your favorites first and hide the games you don’t play. With an account, it follows you to all your devices.',
      de: 'Tippe auf der Startseite auf Bearbeiten, um deine Favoriten nach oben zu holen und Spiele auszublenden, die du nicht spielst. Mit Konto gilt das auf all deinen Geräten.',
    },
  },
  {
    id: '2026-12-bubbles-hive-released',
    after: '1.11.1',
    icon: 'sparkles',
    covers: ['bubbles', 'hive'],
    title: { en: 'Bubbles and Hive are out of beta', de: 'Bubbles und Hive sind raus aus der Beta' },
    text: {
      en: 'Both games are released. The levels are here to stay, and so are your progress and your scores.',
      de: 'Beide Spiele sind jetzt veröffentlicht. Die Level bleiben, und dein Fortschritt und deine Punkte auch.',
    },
    points: {
      en: [
        'Bubbles: 2130 levels with 14 special bubbles, and Zen and Rush under Endless',
        'Hive: 710 levels where you never have to guess, with lessons that teach the solving techniques',
        'New levels keep coming: a daily challenge in each game, and holiday levels',
      ],
      de: [
        'Bubbles: 2130 Level mit 14 besonderen Bubbles, dazu Zen und Rush unter Endlos',
        'Hive: 710 Level, in denen du nie raten musst, mit Lektionen, die dir die Lösungstechniken zeigen',
        'Neue Level kommen immer wieder: jeden Tag eine Herausforderung in jedem Spiel, und Feiertagslevel',
      ],
    },
    // (the others get the games' own announcements, below, as those of released games)
    when: () => playedBubbles() || playedHive(),
  },
  {
    id: '2026-12-jewels',
    after: '1.11.1',
    icon: 'gem',
    image: '/covers/jewels.webp',
    link: { href: '/jewels', label: { en: 'Play Jewels', de: 'Jewels spielen' } },
    title: { en: 'A new game: Jewels', de: 'Ein neues Spiel: Jewels' },
    text: {
      en: 'Swap or turn shining jewels, line up three and set off cascades. It is in beta: levels may still change.',
      de: 'Tausche und drehe funkelnde Juwelen, bringe drei in eine Reihe und löse Kettenreaktionen aus. Es ist in der Beta: Level können sich noch ändern.',
    },
    points: {
      en: [
        '240 levels, with puzzles in between where nothing falls from above',
        'Six modes: Classic, Zen, Rush, Dig (how deep do you get?), Whirl (turn four jewels at a time) and Lanterns (catch them before they drift away)',
        'Daily challenges and holiday levels, with their own leaderboard',
        'Endless, and a workshop to build your own levels and share them',
      ],
      de: [
        '240 Level, dazwischen Rätsel, in denen nichts von oben nachfällt',
        'Sechs Modi: Klassik, Zen, Rush, Graben (wie tief kommst du?), Wirbel (dreh vier Juwelen auf einmal) und Laternen (fang sie, bevor sie davonschweben)',
        'Tägliche Herausforderungen und Feiertagslevel, mit eigener Bestenliste',
        'Endlos, und eine Werkstatt, um eigene Level zu bauen und zu teilen',
      ],
    },
  },
  {
    id: '2026-12-escape',
    after: '1.11.1',
    icon: 'door-open',
    image: '/covers/escape.webp',
    link: { href: '/escape', label: { en: 'Play Escape', de: 'Escape spielen' } },
    title: { en: 'A new game: Escape', de: 'Ein neues Spiel: Escape' },
    text: {
      en: 'Slide the coloured blocks out of the field, each through an exit of its own colour. It is in beta: levels may still change.',
      de: 'Schiebe die farbigen Blöcke aus dem Feld, jeden durch einen Ausgang in seiner Farbe. Es ist in der Beta: Level können sich noch ändern.',
    },
    points: {
      en: [
        '710 levels on fields of every shape, and 14 extras that join one by one: ice, crates, locks, shutters, paint, bombs and more',
        'No clock: take your time, and undo as often as you like',
        'Daily challenges and holiday levels, with their own leaderboard',
        'Endless, and a workshop to build your own levels and share them',
      ],
      de: [
        '710 Level auf Feldern in jeder Form, und 14 Extras, die nach und nach dazukommen: Eis, Kisten, Schlösser, Rolltore, Farbkleckse, Bomben und mehr',
        'Keine Uhr: Lass dir Zeit, und nimm Züge zurück, so oft du willst',
        'Tägliche Herausforderungen und Feiertagslevel, mit eigener Bestenliste',
        'Endlos, und eine Werkstatt, um eigene Level zu bauen und zu teilen',
      ],
    },
  },
  {
    id: '2026-12-new-look',
    after: '1.10.0',
    icon: 'sparkles',
    covers: ['bubbles', 'hive', 'crates'],
    title: { en: 'A new look', de: 'Ein neues Aussehen' },
    text: { en: 'Every page is redrawn, and the games get more room.', de: 'Jede Seite ist neu gezeichnet, und die Spiele bekommen mehr Platz.' },
    points: {
      en: [
        'More space for the level: what you rarely need is behind More',
        'Made for the phone, the tablet and the desktop, whichever way you hold it',
        'Today’s challenges of all games on the home page',
      ],
      de: [
        'Mehr Platz für das Level: Was du selten brauchst, steckt hinter „Mehr“',
        'Gemacht für Handy, Tablet und Computer, egal wie herum du sie hältst',
        'Die heutigen Aufgaben aller Spiele auf der Startseite',
      ],
    },
    note: {
      icon: 'orbit',
      lead: { en: 'Zen has moved.', de: 'Zen ist umgezogen.' },
      text: { en: 'You find it in Bubbles, under Endless.', de: 'Du findest es in Bubbles unter Endlos.' },
      when: playedZen,
    },
  },
  {
    id: '2026-12-hive-anew',
    after: '1.9.0',
    icon: 'hexagon',
    // (no picture: short enough that the choice below shows on a phone without scrolling)
    link: { href: '/hive', label: { en: 'Play Hive', de: 'Hive spielen' } },
    title: { en: 'Hive: a refined difficulty and a fresh start', de: 'Hive: feinere Schwierigkeit und ein Neuanfang' },
    text: {
      en: 'Hive\'s difficulty has been reworked: an Easy level is easy now, and the levels get harder step by step. The tutorials are new, and the solving techniques are taught one at a time.',
      de: 'Die Schwierigkeit von Hive ist überarbeitet: Ein leichtes Level ist jetzt leicht, und die Level werden Schritt für Schritt schwerer. Die Anleitungen sind neu, und die Lösungstechniken werden eine nach der anderen erklärt.',
    },
    points: {
      en: [
        'A new campaign that starts with small lessons',
        'Every level was made anew: the campaign, the daily challenges and the holiday levels start from zero, and so do Hive\'s points on the leaderboard and the progress towards its achievements (what you have earned stays)',
        'Your old levels and results are kept: find them under Challenges, Legacy, with a Legacy board of their own on Hive\'s leaderboard',
      ],
      de: [
        'Eine neue Kampagne, die mit kleinen Lektionen beginnt',
        'Alle Level sind neu gemacht: Die Kampagne, die täglichen Herausforderungen und die Feiertagslevel beginnen bei null, und mit ihnen die Punkte von Hive in der Bestenliste und der Fortschritt bei seinen Erfolgen (was du hast, bleibt)',
        'Deine alten Level und Ergebnisse bleiben: Du findest sie unter Challenges, Legacy, mit einer eigenen Legacy-Liste in der Bestenliste von Hive',
      ],
    },
    when: playedHive,
    option: {
      label: { en: 'Show me the tutorials again', de: 'Zeig mir die Anleitungen noch einmal' },
      hint: {
        en: 'What you have already seen about clues and techniques comes up again where a level needs it.',
        de: 'Was du zu Hinweisen und Techniken schon gesehen hast, erscheint wieder dort, wo ein Level es braucht.',
      },
      checked: true,
      apply: () => hiveSave.forgetSeen(1),
    },
  },
  {
    id: '2026-12-hive',
    after: '1.7.0',
    icon: 'hexagon',
    image: '/covers/hive.webp',
    link: { href: '/hive', label: { en: 'Play Hive', de: 'Hive spielen' } },
    title: { en: 'A new game: Hive', de: 'Ein neues Spiel: Hive' },
    text: {
      en: 'Uncover the honeycomb: every number tells how much honey lies around it, and you never have to guess.',
      de: 'Decke die Honigwabe auf: Jede Zahl verrät, wie viel Honig um sie liegt, und raten musst du nie.',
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
      en: 'Shoot bubbles, match three of a colour and cut whole clusters loose.',
      de: 'Schieß Bubbles, verbinde drei einer Farbe und schneide ganze Trauben ab.',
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
const RETURNING = ['games.crates.v2', 'games.bubbles.v2', 'games.hive.v1', 'games.jewels.v1', 'games.escape.v1', 'games.marbles.v1', 'games.account', 'games.theme', 'games.betaSeen'];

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
  const unseen = news.filter((n) => !seen.includes(n.id) && !n.waits?.());
  // not for this player: seen from now on, so it does not come up once they are one of those it is for
  const others = unseen.filter((n) => n.when && !n.when());
  if (others.length) markNewsSeen(others.map((n) => n.id));
  return unseen.filter((n) => !others.includes(n));
}

export function markNewsSeen(ids: string[]) {
  const seen = read() ?? [];
  write([...seen, ...ids.filter((id) => !seen.includes(id))]);
}
