import { createI18n } from '../i18n';

export const { t, lang } = createI18n({
  en: {
    today: 'Today · {day}', again: 'Play again', loading: 'Loading the challenges',
    offline: 'The list from your last visit.',
    noneTitle: 'No connection', noneText: 'The challenges will be here as soon as you’re back online. The Levels tab works without one.', retry: 'Try again',
    makingTitle: 'Today’s level is still being made', makingText: 'Look again in a few minutes. The days before are ready to play.', makingFirst: 'Look again in a few minutes.', look: 'Look again',
    older: 'Week before', newer: 'Week after', pick: 'Choose a week', of7: '{n} of 7', complete: 'Every day solved', perfect: 'Every day solved on its day',
    'day.open': 'Not solved yet', 'day.late': 'Solved later', 'day.onTime': 'Solved on the day', 'day.locked': 'Not open yet', 'day.none': 'No level for this day', 'day.making': 'Still being made',
    stars: '{n} of 3 stars', starsTip: '{n} of 3 stars, with a tip',
    players: 'Today’s players', all: 'All {n}', allLabel: 'Today’s players: show all {n}', playersLoading: 'Loading today’s players', nobody: 'Nobody has solved it yet',
    you: 'You', notYet: 'Not solved yet', days: '{n} days in a row', days1: '1 day in a row', days0: 'No days in a row', solved: 'Solved', top: 'The first {n} of {total}',
    keep: 'Solve today’s to make it {n} days in a row', keepShort: 'Solve today’s to make it {n}', begin: 'Solve today’s to start a streak', beginShort: 'Start a streak today',
    missing: 'The other players are missing', missingText: 'Their results need a connection. The levels don’t: play on, your result is sent later.',
  },
  de: {
    today: 'Heute · {day}', again: 'Noch einmal', loading: 'Heraus\u00ADforderungen werden geladen',
    offline: 'Die Liste von deinem letzten Besuch.',
    noneTitle: 'Keine Verbindung', noneText: 'Die Heraus\u00ADforderungen sind da, sobald du wieder online bist. Der Tab „Level“ geht auch ohne Verbindung.', retry: 'Erneut versuchen',
    makingTitle: 'Das heutige Level wird noch erstellt', makingText: 'Schau in ein paar Minuten wieder vorbei. Die Tage davor kannst du schon spielen.', makingFirst: 'Schau in ein paar Minuten wieder vorbei.', look: 'Noch einmal schauen',
    older: 'Woche davor', newer: 'Woche danach', pick: 'Woche wählen', of7: '{n} von 7', complete: 'Jeden Tag gelöst', perfect: 'Jeden Tag am selben Tag gelöst',
    'day.open': 'Noch nicht gelöst', 'day.late': 'Später gelöst', 'day.onTime': 'Am selben Tag gelöst', 'day.locked': 'Noch nicht offen', 'day.none': 'Für diesen Tag gibt es kein Level', 'day.making': 'Wird noch erstellt',
    stars: '{n} von 3 Sternen', starsTip: '{n} von 3 Sternen, mit Tipp',
    players: 'Heute dabei', all: 'Alle {n}', allLabel: 'Heute dabei: alle {n} zeigen', playersLoading: 'Heutige Ergebnisse werden geladen', nobody: 'Noch von niemandem gelöst',
    you: 'Du', notYet: 'Noch nicht gelöst', days: '{n} Tage in Folge', days1: '1 Tag in Folge', days0: 'Keine Tage in Folge', solved: 'Gelöst', top: 'Die ersten {n} von {total}',
    keep: 'Löse das heutige, dann sind es {n} Tage in Folge', keepShort: 'Löse das heutige für {n} Tage', begin: 'Löse das heutige und beginne eine Serie', beginShort: 'Beginne heute eine Serie',
    missing: 'Die anderen fehlen gerade', missingText: 'Ihre Ergebnisse brauchen eine Verbindung. Die Level nicht: Spiel weiter, dein Ergebnis wird später gesendet.',
  },
});

export const inARow = (n: number) => (n === 0 ? t('days0') : n === 1 ? t('days1') : t('days', { n }));
