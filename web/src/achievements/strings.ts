import { createI18n } from '../shared/i18n';

export const { lang, t } = createI18n({
  en: {
    title: 'Achievements', back: 'Games', overview: 'Overview', settings: 'Settings',
    bronze: 'Bronze', silver: 'Silver', gold: 'Gold', medals: 'Medals',
    earnedOf: '{n} of {total} achievements', medalsOf: '{n} of {total} medals',
    hidden: 'Secret achievement', hiddenText: 'Keep playing to find out.',
    done: 'Complete', next: 'Next: {medal}', progress: '{n} of {goal}',
    players: '{p} of players', playersShort: '{p}', nobody: 'nobody yet',
    earnedOn: 'Earned on {date}', notYet: 'Not earned yet',
    recent: 'Recently earned', none: 'Nothing earned yet. Solve a level to get started!',
    allGames: 'Over all games', open: 'Show all',
    'g.global': 'Over all games',
    statsNote: 'The shares count the players who signed in and played the game.',
    statsSignIn: 'Sign in to keep your achievements on all your devices. The shares count the players who signed in.',
    testing: 'Testing mode: the achievements here are kept apart from the real ones and never synced. Started empty, they count only what you do from then on.',
    testReset: 'Start over from the real ones', testClear: 'Start empty', testToast: 'Show a toast',
    unlocked: 'Achievement unlocked', unlockedMedal: '{medal} achievement unlocked',
    welcome: 'You already earned {n} achievements', welcome1: 'You already earned an achievement', welcomeText: 'Have a look at what you did so far.',
    show: 'Show', close: 'Close',
    'hunter.title': 'Achievement Hunter', 'hunter.text': 'Earn {n} medals in the games.',
    'everywhere.title': 'Everywhere', 'everywhere.text': 'Play signed in on {n} devices.',
  },
  de: {
    title: 'Erfolge', back: 'Spiele', overview: 'Übersicht', settings: 'Einstellungen',
    bronze: 'Bronze', silver: 'Silber', gold: 'Gold', medals: 'Medaillen',
    earnedOf: '{n} von {total} Erfolgen', medalsOf: '{n} von {total} Medaillen',
    hidden: 'Geheimer Erfolg', hiddenText: 'Spiel weiter, um ihn zu entdecken.',
    done: 'Abgeschlossen', next: 'Nächste: {medal}', progress: '{n} von {goal}',
    players: '{p} der Spieler', playersShort: '{p}', nobody: 'noch niemand',
    earnedOn: 'Erreicht am {date}', notYet: 'Noch nicht erreicht',
    recent: 'Zuletzt erreicht', none: 'Noch nichts erreicht. Löse ein Level, um loszulegen!',
    allGames: 'Über alle Spiele', open: 'Alle zeigen',
    'g.global': 'Über alle Spiele',
    statsNote: 'Die Anteile zählen die Spieler, die sich angemeldet und das Spiel gespielt haben.',
    statsSignIn: 'Melde dich an, um deine Erfolge auf allen Geräten zu haben. Die Anteile zählen die angemeldeten Spieler.',
    testing: 'Testmodus: Die Erfolge hier sind von den echten getrennt und werden nie synchronisiert. Leer gestartet, zählt nur, was du ab dann tust.',
    testReset: 'Neu von den echten starten', testClear: 'Leer starten', testToast: 'Hinweis zeigen',
    unlocked: 'Erfolg erreicht', unlockedMedal: 'Erfolg in {medal} erreicht',
    welcome: 'Du hast schon {n} Erfolge erreicht', welcome1: 'Du hast schon einen Erfolg erreicht', welcomeText: 'Schau dir an, was du bisher geschafft hast.',
    show: 'Ansehen', close: 'Schließen',
    'hunter.title': 'Erfolgsjäger', 'hunter.text': 'Hole {n} Medaillen in den Spielen.',
    'everywhere.title': 'Überall dabei', 'everywhere.text': 'Spiele angemeldet auf {n} Geräten.',
  },
});

const pct = lang === 'de' ? '\u202f%' : '%';
export const fmtPercent = (p: number) => (p > 0 && p < 1 ? `< 1${pct}` : `${Math.round(p).toLocaleString(lang)}${pct}`);
