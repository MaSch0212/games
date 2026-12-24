import { createI18n } from '../i18n';

export const { t } = createI18n({
  en: {
    difficulty: 'Difficulty', easiest: 'Easiest new level', hardest: 'Hardest new level', newLevel: 'New level', everyLevel: 'every level made here', options: 'Options', changed: 'changed', reset: 'Reset',
    yours: 'Your levels', checked: 'Every new level is checked, so it can always be solved.',
    empty: 'No levels yet', emptyText: 'Choose how hard they may be and press New level. Every level stays here, so you can play it again.',
    making: 'Making a level…', makingText: 'Every level is checked for a solution first.', cancel: 'Cancel',
    notMade: 'No level found', notMadeText: 'Levels are made by chance, so trying again can find one with the same options.', notMadeMore: 'Still none after a few tries? Then allow more in the options.', again: 'Try again',
    title: 'Options for new levels', save: 'Save', size: 'Size', smallest: 'Smallest size', largest: 'Largest size', any: 'Any', cells: 'Cells', oneCell: 'At least one',
    how: 'How they are chosen', mix: 'Surprise me', pick: 'Only my pick',
    mixText: 'Each level gets a random mix. Take out what you don’t like.', pickText: 'Levels use only what you pick. Pick nothing for plain levels.',
    allOn: 'All {n} may come', someOn: '{k} of {n} may come', noneOn: 'None may come', picked: '{n} picked', picked0: 'Nothing picked', all: 'All', none: 'None',
    anySize: 'any size', without: 'without {list}', only: 'only {list}', onlyN: 'only {k} of {n}', plain: 'plain levels',
  },
  de: {
    difficulty: 'Schwierigkeit', easiest: 'Leichtestes neues Level', hardest: 'Schwerstes neues Level', newLevel: 'Neues Level', everyLevel: 'jedes hier erstellte Level', options: 'Optionen', changed: 'geändert', reset: 'Zurücksetzen',
    yours: 'Deine Level', checked: 'Jedes neue Level wird geprüft und ist immer lösbar.',
    empty: 'Noch keine Level', emptyText: 'Wähle, wie schwer sie sein dürfen, und tippe auf „Neues Level“. Jedes Level bleibt hier, du kannst es also noch einmal spielen.',
    making: 'Baue ein Level…', makingText: 'Jedes Level wird zuerst auf eine Lösung geprüft.', cancel: 'Abbrechen',
    notMade: 'Kein Level gefunden', notMadeText: 'Level entstehen zufällig. Ein neuer Versuch kann mit denselben Optionen eines finden.', notMadeMore: 'Nach einigen Versuchen immer noch keins? Dann erlaube in den Optionen mehr.', again: 'Erneut versuchen',
    title: 'Optionen für neue Level', save: 'Speichern', size: 'Größe', smallest: 'Kleinste Größe', largest: 'Größte Größe', any: 'Jede', cells: 'Zellen', oneCell: 'Mindestens eine',
    how: 'Wie sie gewählt werden', mix: 'Überrasch mich', pick: 'Nur meine Wahl',
    mixText: 'Jedes Level bekommt eine zufällige Mischung. Nimm heraus, was du nicht magst.', pickText: 'Level nutzen nur, was du wählst. Wähle nichts für schlichte Level.',
    allOn: 'Alle {n} können kommen', someOn: '{k} von {n} können kommen', noneOn: 'Nichts davon kommt', picked: '{n} gewählt', picked0: 'Nichts gewählt', all: 'Alle', none: 'Keine',
    anySize: 'jede Größe', without: 'ohne {list}', only: 'nur {list}', onlyN: 'nur {k} von {n}', plain: 'schlichte Level',
  },
});
