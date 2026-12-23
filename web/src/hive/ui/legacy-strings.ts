// The words of Hive's Legacy view.
import { createI18n } from '../../shared/i18n';

export const { t, lang } = createI18n({
  en: {
    legacy: 'Legacy', collections: 'Collections', choose: '{name}, {n} of {total}: choose another collection',
    campaign: 'Campaign', daily: 'Daily challenges', holiday: 'Holidays',
    of: '{n} of {total}', solved: '{n} of {total} solved', open: 'All are open', levels: '{n} levels', levels1: '1 level', level: 'Level {n}',
    intro: 'The levels from before Hive’s difficulty changed, with your results. They are rated by today’s rules: most are harder than their old name said, and Unfair ones cannot be solved without trying a cap out. They count for the Legacy leaderboard only.',
    difficulty: 'Difficulty', filter: 'Filter', filterOn: 'Filter, on', all: 'All', reset: 'Reset',
  },
  de: {
    legacy: 'Legacy', collections: 'Sammlungen', choose: '{name}, {n} von {total}: andere Sammlung wählen',
    campaign: 'Kampagne', daily: 'Tagesaufgaben', holiday: 'Feiertage',
    of: '{n} von {total}', solved: '{n} von {total} gelöst', open: 'Alle sind offen', levels: '{n} Level', levels1: '1 Level', level: 'Level {n}',
    intro: 'Die Level von früher, bevor sich die Schwierigkeit von Hive geändert hat, mit deinen Ergebnissen. Bewertet sind sie nach den heutigen Regeln: Die meisten sind schwerer, als ihr alter Name sagte, und unfaire lassen sich nicht lösen, ohne einen Deckel auszuprobieren. Sie zählen nur für die Legacy-Bestenliste.',
    difficulty: 'Schwierigkeit', filter: 'Filter', filterOn: 'Filter, an', all: 'Alle', reset: 'Zurücksetzen',
  },
});
