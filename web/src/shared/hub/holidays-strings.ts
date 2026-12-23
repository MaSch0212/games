// The words of the holiday levels: their card on Levels, the list and the boards under Challenges, Holidays.
import type { HolidayId } from '../holiday';
import { createI18n } from '../i18n';

export const { t } = createI18n({
  en: {
    list: 'Holidays', past: 'Past holidays', now: 'On now', today: 'Today', next: 'Next', solved: 'solved',
    none: 'No holiday yet', noneText: 'The levels of the first holiday appear here when it starts.',
    loading: 'Loading the holidays', offline: 'No connection', offlineText: 'The challenges will be here as soon as you’re back online. The Levels tab works without one.', again: 'Try again', saved: 'The list from your last visit.',
    doorOpen: 'Door {n} is open', doorLocked: 'Door {n} opens on {n} December', coming: 'still being prepared',
    n: '{n} of {total}', 'n.solved': '{n} of {total} solved', 'n.easter': '{n} of {total} painted', 'n.halloween': '{n} of {total} lit', 'n.newyear': '{n} of {total} set off',
    christmas: 'Christmas', newyear: 'New Year', easter: 'Easter', carnival: 'Carnival', valentine: 'Valentine’s Day', halloween: 'Halloween', aprilfools: 'April Fools’ Day',
    'levels.christmas': 'Advent calendar', 'levels.newyear': 'New Year levels', 'levels.easter': 'Easter levels', 'levels.carnival': 'Carnival levels',
    'levels.valentine': 'Valentine levels', 'levels.halloween': 'Halloween levels', 'levels.aprilfools': 'April Fools’ levels',
    'piece.christmas': 'Door {n}', 'piece.newyear': 'Rocket {n}', 'piece.easter': 'Egg {n}', 'piece.carnival': 'Mask {n}', 'piece.valentine': 'Heart {n}', 'piece.halloween': 'Pumpkin {n}', 'piece.aprilfools': 'Joke box {n}',
  },
  de: {
    list: 'Feiertage', past: 'Vergangene Feiertage', now: 'Läuft gerade', today: 'Heute', next: 'Nächstes', solved: 'gelöst',
    none: 'Noch kein Feiertag', noneText: 'Die Level des ersten Feiertags erscheinen hier, wenn er beginnt.',
    loading: 'Feiertage werden geladen', offline: 'Keine Verbindung', offlineText: 'Die Herausforderungen sind wieder da, sobald du online bist. Der Tab „Level“ geht auch ohne Verbindung.', again: 'Erneut versuchen', saved: 'Die Liste von deinem letzten Besuch.',
    doorOpen: 'Türchen {n} ist offen', doorLocked: 'Türchen {n} öffnet am {n}. Dezember', coming: 'wird noch vorbereitet',
    n: '{n} von {total}', 'n.solved': '{n} von {total} gelöst', 'n.easter': '{n} von {total} bemalt', 'n.halloween': '{n} von {total} leuchten', 'n.newyear': '{n} von {total} gezündet',
    christmas: 'Weihnachten', newyear: 'Silvester', easter: 'Ostern', carnival: 'Karneval', valentine: 'Valentinstag', halloween: 'Halloween', aprilfools: '1. April',
    'levels.christmas': 'Adventskalender', 'levels.newyear': 'Silvester-Level', 'levels.easter': 'Oster-Level', 'levels.carnival': 'Karnevals-Level',
    'levels.valentine': 'Valentins-Level', 'levels.halloween': 'Halloween-Level', 'levels.aprilfools': 'Level zum 1. April',
    'piece.christmas': 'Türchen {n}', 'piece.newyear': 'Rakete {n}', 'piece.easter': 'Ei {n}', 'piece.carnival': 'Maske {n}', 'piece.valentine': 'Herz {n}', 'piece.halloween': 'Kürbis {n}', 'piece.aprilfools': 'Scherzkiste {n}',
  },
});

/** "Advent calendar 2026", "Easter 2027". */
export const setName = (s: { holiday: HolidayId; year: number }) => `${t(s.holiday === 'christmas' ? 'levels.christmas' : s.holiday)} ${s.year}`;
export const pieceName = (h: HolidayId, n: number) => t(`piece.${h}`, { n });
const OWN_WORD: HolidayId[] = ['easter', 'halloween', 'newyear'];
/** How many are solved, in the holiday's own word while it is on ("7 of 24 painted"). */
export const countText = (h: HolidayId, n: number, total: number, own = true) => t(own && OWN_WORD.includes(h) ? `n.${h}` : 'n.solved', { n, total });
