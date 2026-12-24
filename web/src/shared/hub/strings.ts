import { createI18n } from '../i18n';

export const { t, lang } = createI18n({
  en: {
    help: 'Help', games: 'Games', levels: 'Levels', challenges: 'Challenges', endless: 'Endless', workshop: 'Workshop', views: 'Show',
    nextUp: 'Next up', inPlay: 'In play', play: 'Play', resume: 'Resume', level: 'Level {n}', locked: 'Level {n}, locked', stars: '{n} of 3 stars', starsTip: '{n} of 3 stars, with a tip',
    today: 'Today’s challenge', waiting: 'Today’s challenge is waiting', days: '{n} days in a row', days1: '1 day in a row', solved: 'Solved', open: 'Start a streak today',
    of: '{n} of {total}', ofLabel: '{n} of {total} levels solved', matching: '{n} levels', matching1: '1 level', everyLevel: 'every level of the campaign', noMatch: 'No level matches the filter', noMatchText: 'Nothing is missing on the levels you have solved.', noneSolved: 'It shows levels you have solved, and there are none yet.', showAll: 'Show all levels',
    toLevel: 'Scroll to level {n}', totalStars: 'Stars', loading: 'Loading the levels', failed: 'The levels didn’t load', failedText: 'Check your connection, then try again.', again: 'Try again',
    testing: 'Testing mode: every level is open.', testingOff: 'Switch off',
  },
  de: {
    help: 'Hilfe', games: 'Spiele', levels: 'Level', challenges: 'Challenges', endless: 'Endlos', workshop: 'Werkstatt', views: 'Anzeigen',
    nextUp: 'Als Nächstes', inPlay: 'Angefangen', play: 'Spielen', resume: 'Weiter', level: 'Level {n}', locked: 'Level {n}, gesperrt', stars: '{n} von 3 Sternen', starsTip: '{n} von 3 Sternen, mit Tipp',
    today: 'Tagesaufgabe', waiting: 'Die heutige Tagesaufgabe wartet', days: '{n} Tage in Folge', days1: '1 Tag in Folge', solved: 'Gelöst', open: 'Starte heute eine Serie',
    of: '{n} von {total}', ofLabel: '{n} von {total} Leveln gelöst', matching: '{n} Level', matching1: '1 Level', everyLevel: 'jedes Level der Kampagne', noMatch: 'Kein Level passt zum Filter', noMatchText: 'Bei deinen gelösten Leveln fehlt nichts.', noneSolved: 'Er zeigt Level, die du gelöst hast, und noch gibt es keine.', showAll: 'Alle Level zeigen',
    toLevel: 'Zu Level {n} scrollen', totalStars: 'Sterne', loading: 'Level werden geladen', failed: 'Die Level wurden nicht geladen', failedText: 'Prüfe deine Verbindung und versuche es noch einmal.', again: 'Erneut versuchen',
    testing: 'Testmodus: Alle Level sind offen.', testingOff: 'Ausschalten',
  },
});

/** A number with its thousands apart: 2,130, in German 2.130. */
export const count = (n: number) => n.toLocaleString(lang);
export const inARow = (n: number) => (n === 1 ? t('days1') : t('days', { n }));
