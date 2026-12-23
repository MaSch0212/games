import { createI18n } from '../i18n';

export const { t, lang } = createI18n({
  en: {
    mine: 'My levels', others: 'Other players', newLevel: 'New level', drafts: 'Drafts', shared: 'Shared', onlyYou: 'Only you see these', anyone: 'Anyone can play these',
    untitled: 'Untitled level', anonymous: 'anonymous', by: 'by {name}', play: 'Play {name}', more: '{name}: more',
    edit: 'Edit', view: 'View', copy: 'Edit a copy', copyOf: '{name} (copy)', share: 'Share', delete: 'Delete', link: 'Copy link', linked: 'Link copied', linkFailed: 'The link couldn’t be copied',
    noteUnchecked: 'Possible once the level is checked: open it in the editor.', noteBad: 'Possible once the level can be solved: open it in the editor.',
    noteShared: 'Shared levels stay as they are, so they cannot be changed or deleted.',
    deleteTitle: 'Delete “{name}”?', deleteText: 'This cannot be undone.', keep: 'Keep it',
    today: 'Changed today', changed: 'Changed on {date}', canShare: 'Can be shared · {what}', unchecked: 'Not checked',
    first: 'Build your first level', account: 'Sign in to have your levels on all your devices and to share them.', signIn: 'Sign in',
    search: 'Search by level or player', searchFor: 'Level or player', filter: 'Filter', difficulty: 'Difficulty', from: 'Easiest difficulty', to: 'Hardest difficulty', all: 'All',
    tier1: 'Easy', tier2: 'Medium', tier3: 'Hard', tier4: 'Expert', tier5: 'Master',
    result: 'My result', unsolved: 'Not solved yet', solved: 'Solved', noStars: 'No 3 stars yet', notYet: 'Not {name} yet',
    sort: 'Sort by', new: 'Newest', easy: 'Easiest', hard: 'Hardest', newFirst: 'Newest first', easyFirst: 'Easiest first', hardFirst: 'Hardest first',
    reset: 'Reset', show: 'Show {n} levels', show1: 'Show 1 level', count: '{n} levels', count1: '1 level',
    noFit: 'No level fits', noFitText: 'Try a wider filter, or another word.', clear: 'Clear the filter',
    nobody: 'Nobody has shared a level yet', nobodyText: 'Yours could be the first.', loading: 'Loading the levels',
    offline: 'No connection', offlineText: 'The levels of other players could not be loaded.', last: 'The list from your last visit.', again: 'Try again',
  },
  de: {
    mine: 'Meine Level', others: 'Andere Spieler', newLevel: 'Neues Level', drafts: 'Entwürfe', shared: 'Geteilt', onlyYou: 'Nur du siehst sie', anyone: 'Alle können sie spielen',
    untitled: 'Level ohne Namen', anonymous: 'anonym', by: 'von {name}', play: '{name} spielen', more: '{name}: mehr',
    edit: 'Bearbeiten', view: 'Ansehen', copy: 'Kopie bearbeiten', copyOf: '{name} (Kopie)', share: 'Teilen', delete: 'Löschen', link: 'Link kopieren', linked: 'Link kopiert', linkFailed: 'Link nicht kopiert',
    noteUnchecked: 'Geht, sobald das Level geprüft ist: Öffne es im Editor.', noteBad: 'Geht, sobald das Level lösbar ist: Öffne es im Editor.',
    noteShared: 'Geteilte Level bleiben, wie sie sind: Sie lassen sich nicht ändern oder löschen.',
    deleteTitle: '„{name}“ löschen?', deleteText: 'Das lässt sich nicht rückgängig machen.', keep: 'Behalten',
    today: 'Heute geändert', changed: 'Geändert am {date}', canShare: 'Kann geteilt werden · {what}', unchecked: 'Nicht geprüft',
    first: 'Baue dein erstes Level', account: 'Melde dich an, um deine Level auf allen Geräten zu haben und sie zu teilen.', signIn: 'Anmelden',
    search: 'Nach Level oder Spieler suchen', searchFor: 'Level oder Spieler', filter: 'Filter', difficulty: 'Schwierigkeit', from: 'Leichteste Schwierigkeit', to: 'Schwerste Schwierigkeit', all: 'Alle',
    tier1: 'Leicht', tier2: 'Mittel', tier3: 'Schwer', tier4: 'Experte', tier5: 'Meister',
    result: 'Mein Ergebnis', unsolved: 'Noch nicht gelöst', solved: 'Gelöst', noStars: 'Noch keine 3 Sterne', notYet: 'Noch nicht {name}',
    sort: 'Sortieren', new: 'Neueste', easy: 'Leichteste', hard: 'Schwerste', newFirst: 'Neueste zuerst', easyFirst: 'Leichteste zuerst', hardFirst: 'Schwerste zuerst',
    reset: 'Zurücksetzen', show: '{n} Level zeigen', show1: '1 Level zeigen', count: '{n} Level', count1: '1 Level',
    noFit: 'Kein Level passt', noFitText: 'Versuche es mit einem weiteren Filter oder einem anderen Wort.', clear: 'Filter aufheben',
    nobody: 'Noch hat niemand ein Level geteilt', nobodyText: 'Deins könnte das erste sein.', loading: 'Level werden geladen',
    offline: 'Keine Verbindung', offlineText: 'Die Level der anderen Spieler konnten nicht geladen werden.', last: 'Die Liste von deinem letzten Besuch.', again: 'Erneut versuchen',
  },
});

/** A day in the player's language ("14 December"), with its year when that is another one. */
export function dayOf(time: number | string, today = new Date()): string {
  const d = new Date(time);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', ...(d.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }) }).format(d);
}
export const sameDay = (time: number, today = new Date()) => new Date(time).toDateString() === today.toDateString();
/** A badge's name inside a sentence: German writes it small there. */
export const inSentence = (name: string) => (lang === 'de' ? name.toLowerCase() : name);
