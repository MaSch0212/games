// The words of Zen and Rush in the overview.
import { createI18n } from '../../shared/i18n';

export const { t, lang } = createI18n({
  en: {
    rush: 'Rush', zen: 'Zen',
    rushBest: 'Your best', rushLine: 'The board slides down, faster and faster', rushEmpty: 'Play a run and take the top step.',
    'rush.1': 'Last as long as you can', 'rush.1.text': 'Your score is the time you keep the board away.',
    'rush.2': 'Mind the line', 'rush.2.text': 'The run is over when a bubble reaches the line above the cannon.',
    'rush.3': 'Too slow?', 'rush.3.text': 'Hold Faster: the clock runs 4 times as fast, and that time counts.',
    zenTotal: 'Your points', zenWaiting: 'Your board is waiting: {n} points so far', zenLine: 'No end, no hurry', zenEmpty: 'Play a little and take the top step.',
    'zen.1': 'Pop and drop', 'zen.1.text': '10 points a bubble and more the bigger the group. Falling bubbles score far more.',
    'zen.2': 'No end', 'zen.2.text': 'New rows keep coming, some easy, some harder. Shoot as often as you like.',
    'zen.3': 'Always kept', 'zen.3.text': 'Leave whenever you want. Your board and your points stay.',
    moved: 'Zen has moved', movedText: 'You find it under Endless now. Your points and your board are still there.', movedGo: 'Go to Zen', movedOk: 'Got it',
  },
  de: {
    rush: 'Rush', zen: 'Zen',
    rushBest: 'Deine Bestzeit', rushLine: 'Das Feld rutscht herunter, immer schneller', rushEmpty: 'Spiel einen Lauf und hol dir den ersten Platz.',
    'rush.1': 'Halte durch', 'rush.1.text': 'Es zählt die Zeit, in der du das Feld fernhältst.',
    'rush.2': 'Achte auf die Linie', 'rush.2.text': 'Der Lauf ist vorbei, wenn eine Blase die Linie über der Kanone erreicht.',
    'rush.3': 'Zu langsam?', 'rush.3.text': 'Halte „Schneller“: Die Uhr läuft 4-mal so schnell, und diese Zeit zählt.',
    zenTotal: 'Deine Punkte', zenWaiting: 'Dein Feld wartet: {n} Punkte bisher', zenLine: 'Kein Ende, keine Eile', zenEmpty: 'Spiel ein bisschen und hol dir den ersten Platz.',
    'zen.1': 'Platzen und fallen', 'zen.1.text': '10 Punkte je Blase und mehr, je größer die Gruppe. Fallende Blasen bringen viel mehr.',
    'zen.2': 'Kein Ende', 'zen.2.text': 'Es kommen immer neue Reihen, mal leicht, mal schwerer. Schieß, so oft du magst.',
    'zen.3': 'Immer gespeichert', 'zen.3.text': 'Hör auf, wann du willst. Dein Feld und deine Punkte bleiben.',
    moved: 'Zen ist umgezogen', movedText: 'Du findest es jetzt unter Endlos. Deine Punkte und dein Feld sind noch da.', movedGo: 'Zu Zen', movedOk: 'Verstanden',
  },
});

/** The three rules of a mode, with their icons. */
export const rules = (mode: string, icons: string[]) => icons.map((icon, i) => ({ icon, title: t(`${mode}.${i + 1}`), text: t(`${mode}.${i + 1}.text`) }));
