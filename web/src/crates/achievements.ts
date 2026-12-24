// Crates' achievements: the list with its goals, how far the player is with each, and what a level on screen counts
// for them (createAttemptTracker). Most are worked out from the saved progress, so players earn what they already did;
// the rest count from now on (undos, teleports, wins in a row, ...).
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { dayNumber } from './core/dates.js';
import { K, starLimits, starsFor } from './core/engine.js';
import { endless } from './state/endless';
import { loadCampaign } from './state/levels';
import { mine } from './state/mine';
import { ratedCount } from './state/ratings';
import { save as defaultSave, type Save } from './state/save';
import { sharedLevels } from './state/shared';
import type { LevelDef } from './state/types';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.tiles': 'Specialists', 'g.tricks': 'Tricks of the trade',
    'g.fun': 'Persistence and fun', 'g.endless': 'Endless', 'g.daily': 'Daily challenges', 'g.workshop': 'Workshop',
    'gs.tricks': 'Tricks', 'gs.fun': 'Fun', 'gs.daily': 'Daily',
    'first-push.title': 'First Push', 'first-push.text': 'Solve your first level.',
    'career.title': 'Warehouse Career', 'career.text': 'Solve {n} levels of the campaign.',
    'master-class.title': 'Master Class', 'master-class.text': 'Solve {n} Master levels of the campaign without a tip.',
    'master-class.text1': 'Solve a Master level of the campaign without a tip.',
    'starry-night.title': 'Starry Night', 'starry-night.text': 'Earn 3 stars on {n} levels of the campaign, without a tip.',
    'all-tiles.title': 'Jack of All Tiles', 'all-tiles.text': 'Solve levels with {n} different special tiles.',
    'steady-hands.title': 'Steady Hands', 'steady-hands.text': 'Earn the Flawless badge on {n} levels of Medium or harder.', 'steady-hands.text1': 'Earn the Flawless badge on a level of Medium or harder.',
    'perfectionist.title': 'Perfectionist', 'perfectionist.text': 'Earn the Optimal badge on {n} levels of Medium or harder.', 'perfectionist.text1': 'Earn the Optimal badge on a level of Medium or harder.',
    'impossible.title': 'The Impossible', 'impossible.text': 'Earn the Optimal badge on {n} levels.',
    'outsmarted.title': 'Outsmarted the Solver', 'outsmarted.text': 'Solve a level in fewer moves than the best possible.',
    'on-a-roll.title': 'On a Roll', 'on-a-roll.text': 'Win {n} levels in a row with the Flawless badge.',
    'no-help.title': 'No Help Needed', 'no-help.text': 'Solve {n} Hard or harder levels in a row without a tip.',
    'clean-master.title': 'Clean Master', 'clean-master.text': 'Solve {n} Master levels without a tip, without undo and without ever getting stuck.',
    'clean-master.text1': 'Solve a Master level without a tip, without undo and without ever getting stuck.',
    'frequent-flyer.title': 'Frequent Flyer', 'frequent-flyer.text': 'Teleport yourself or a box {n} times.',
    'bridge-builder.title': 'Bridge Builder', 'bridge-builder.text': 'Fill {n} holes with boxes.',
    'lockpick.title': 'Lockpick', 'lockpick.text': 'Open {n} locks.',
    'long-slide.title': 'Long Slide', 'long-slide.text': 'Move a box {n} squares with a single push.',
    'repaint.title': 'Repaint Job', 'repaint.text': 'Paint the same box {n} times in one go at a level.',
    'doorman.title': 'Doorman', 'doorman.text': 'Walk through open doors {n} times.',
    'dont-panic.title': "Don't Panic", 'dont-panic.text': 'Solve {n} levels after the game warned you that you were stuck.',
    'dont-panic.text1': 'Solve a level after the game warned you that you were stuck.',
    'second-thoughts.title': 'Second Thoughts', 'second-thoughts.text': 'Undo {n} moves.',
    'stubborn.title': 'Stubborn', 'stubborn.text': 'Restart a level {n} times, then solve it.',
    'scenic-route.title': 'Scenic Route', 'scenic-route.text': 'Solve a level with at least three times the moves needed for 3 stars.',
    'night-shift.title': 'Night Shift', 'night-shift.text': 'Solve {n} levels between midnight and 4 a.m.', 'night-shift.text1': 'Solve a level between midnight and 4 a.m.',
    'infinite.title': 'Infinite Warehouse', 'infinite.text': 'Solve {n} Endless levels.',
    'kitchen-sink.title': 'Kitchen Sink', 'kitchen-sink.text': 'Solve an Endless level with {n} different special tiles.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Solve {n} Endless levels at Master difficulty.', 'endless-master.text1': 'Solve an Endless level at Master difficulty.',
    'punctual.title': 'Punctual', 'punctual.text': 'Solve {n} daily challenges on their own day.',
    'daily-habit.title': 'Daily Habit', 'daily-habit.text': 'Solve the daily challenge on its day {n} days in a row.',
    'perfect-week.title': 'Perfect Week', 'perfect-week.text': 'Solve all seven daily challenges of {n} weeks on their day.',
    'perfect-week.text1': 'Solve all seven daily challenges of a week on their day.',
    'regular.title': 'Regular', 'regular.text': 'Solve {n} daily challenges.',
    'week-complete.title': 'Week Complete', 'week-complete.text': 'Solve all seven daily challenges of {n} weeks, on any day.',
    'week-complete.text1': 'Solve all seven daily challenges of a week, on any day.',
    'sunday-best.title': 'Sunday Best', 'sunday-best.text': 'Solve {n} Sunday challenges, the big room of the week.',
    'sunday-best.text1': 'Solve a Sunday challenge, the big room of the week.',
    'architect.title': 'Architect', 'architect.text': 'Build {n} levels with a solution in the editor.', 'architect.text1': 'Build a level with a solution in the editor.',
    'published.title': 'Published', 'published.text': 'Share {n} of your levels.', 'published.text1': 'Share one of your levels.',
    'crowd-pleaser.title': 'Crowd Pleaser', 'crowd-pleaser.text': '{n} other players solve one of your shared levels.',
    'critics-choice.title': "Critics' Choice", 'critics-choice.text': 'One of your shared levels gets {n} ratings and 4 stars or more on average.',
    'tourist.title': 'Tourist', 'tourist.text': 'Solve {n} levels shared by other players.', 'tourist.text1': 'Solve a level shared by another player.',
    'critic.title': 'Critic', 'critic.text': 'Rate {n} levels.',
    'tile.text': 'Solve {n} levels with {tile}.',
    'with.color': 'coloured boxes', 'with.ice': 'ice', 'with.arrow': 'one-way gates', 'with.tele': 'teleporters', 'with.hole': 'holes', 'with.door': 'doors', 'with.fence': 'steps', 'with.sticky': 'sticky targets', 'with.laser': 'lasers', 'with.invdoor': 'inverted doors', 'with.alldoor': 'all-plate doors', 'with.paint': 'paint', 'with.key': 'keys and locks', 'with.exit': 'an exit', 'with.belt': 'conveyor belts', 'with.deflect': 'deflectors', 'with.btele': 'box teleporters', 'with.crumble': 'crumbling floor', 'with.latch': 'latching switches', 'with.pull': 'magnets',
    'tile.color': 'Colour Coordinator', 'tile.ice': 'Ice Skater', 'tile.arrow': 'One Way Only', 'tile.tele': 'Beam Me Up',
    'tile.hole': 'Mind the Gap', 'tile.door': 'Gatekeeper', 'tile.fence': 'Step by Step', 'tile.sticky': 'Sticky Fingers',
    'tile.laser': 'Laser Dancer', 'tile.invdoor': 'Upside Down', 'tile.alldoor': 'All Together Now', 'tile.paint': 'Painter',
    'tile.key': 'Locksmith', 'tile.exit': 'Way Out', 'tile.belt': 'Conveyor Captain', 'tile.deflect': 'Bank Shot',
    'tile.btele': 'Box Express', 'tile.crumble': 'Light Feet', 'tile.latch': 'Switch Master', 'tile.pull': 'Magnetic Personality',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.tiles': 'Spezialisten', 'g.tricks': 'Kniffe',
    'g.fun': 'Ausdauer und Spaß', 'g.endless': 'Endlos', 'g.daily': 'Tagesrätsel', 'g.workshop': 'Werkstatt',
    'gs.tricks': 'Kniffe', 'gs.fun': 'Spaß', 'gs.daily': 'Täglich',
    'first-push.title': 'Der erste Schubs', 'first-push.text': 'Löse dein erstes Level.',
    'career.title': 'Lagerkarriere', 'career.text': 'Löse {n} Level der Kampagne.',
    'master-class.title': 'Meisterklasse', 'master-class.text': 'Löse {n} Meister-Level der Kampagne ohne Tipp.',
    'master-class.text1': 'Löse ein Meister-Level der Kampagne ohne Tipp.',
    'starry-night.title': 'Sternennacht', 'starry-night.text': 'Hole 3 Sterne in {n} Leveln der Kampagne, ohne Tipp.',
    'all-tiles.title': 'Hansdampf in allen Feldern', 'all-tiles.text': 'Löse Level mit {n} verschiedenen Spezialfeldern.',
    'steady-hands.title': 'Ruhige Hand', 'steady-hands.text': 'Hole das Abzeichen Makellos in {n} Leveln ab Mittel.', 'steady-hands.text1': 'Hole das Abzeichen Makellos in einem Level ab Mittel.',
    'perfectionist.title': 'Perfektionist', 'perfectionist.text': 'Hole das Abzeichen Optimal in {n} Leveln ab Mittel.', 'perfectionist.text1': 'Hole das Abzeichen Optimal in einem Level ab Mittel.',
    'impossible.title': 'Das Unmögliche', 'impossible.text': 'Hole das Abzeichen Optimal in {n} Leveln.',
    'outsmarted.title': 'Schlauer als der Löser', 'outsmarted.text': 'Löse ein Level in weniger Zügen als bestmöglich.',
    'on-a-roll.title': 'Siegesserie', 'on-a-roll.text': 'Gewinne {n} Level hintereinander mit dem Abzeichen Makellos.',
    'no-help.title': 'Ich schaff das allein', 'no-help.text': 'Löse {n} schwere oder schwierigere Level hintereinander ohne Tipp.',
    'clean-master.title': 'Blitzsauberer Meister', 'clean-master.text': 'Löse {n} Meister-Level ohne Tipp, ohne Rückgängig und ohne dich je festzufahren.',
    'clean-master.text1': 'Löse ein Meister-Level ohne Tipp, ohne Rückgängig und ohne dich je festzufahren.',
    'frequent-flyer.title': 'Vielflieger', 'frequent-flyer.text': 'Teleportiere dich oder eine Kiste {n}-mal.',
    'bridge-builder.title': 'Brückenbauer', 'bridge-builder.text': 'Fülle {n} Löcher mit Kisten.',
    'lockpick.title': 'Knacker', 'lockpick.text': 'Öffne {n} Schlösser.',
    'long-slide.title': 'Rutschpartie', 'long-slide.text': 'Bewege eine Kiste mit einem Schub {n} Felder weit.',
    'repaint.title': 'Neuer Anstrich', 'repaint.text': 'Streiche dieselbe Kiste in einem Anlauf {n}-mal um.',
    'doorman.title': 'Türsteher', 'doorman.text': 'Geh {n}-mal durch offene Türen.',
    'dont-panic.title': 'Keine Panik', 'dont-panic.text': 'Löse {n} Level, nachdem das Spiel dich gewarnt hat, dass du feststeckst.',
    'dont-panic.text1': 'Löse ein Level, nachdem das Spiel dich gewarnt hat, dass du feststeckst.',
    'second-thoughts.title': 'Kommando zurück', 'second-thoughts.text': 'Mache {n} Züge rückgängig.',
    'stubborn.title': 'Dickkopf', 'stubborn.text': 'Starte ein Level {n}-mal neu und löse es dann.',
    'scenic-route.title': 'Panoramaroute', 'scenic-route.text': 'Löse ein Level mit mindestens dreimal so vielen Zügen wie für 3 Sterne nötig.',
    'night-shift.title': 'Nachtschicht', 'night-shift.text': 'Löse {n} Level zwischen Mitternacht und 4 Uhr.', 'night-shift.text1': 'Löse ein Level zwischen Mitternacht und 4 Uhr.',
    'infinite.title': 'Endloses Lager', 'infinite.text': 'Löse {n} Endlos-Level.',
    'kitchen-sink.title': 'Alles drin', 'kitchen-sink.text': 'Löse ein Endlos-Level mit {n} verschiedenen Spezialfeldern.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Löse {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Löse ein Endlos-Level der Stufe Meister.',
    'punctual.title': 'Pünktlich', 'punctual.text': 'Löse {n} Tagesrätsel an ihrem Tag.',
    'daily-habit.title': 'Tägliche Gewohnheit', 'daily-habit.text': 'Löse das Tagesrätsel {n} Tage in Folge an seinem Tag.',
    'perfect-week.title': 'Perfekte Woche', 'perfect-week.text': 'Löse alle sieben Tagesrätsel von {n} Wochen an ihrem Tag.',
    'perfect-week.text1': 'Löse alle sieben Tagesrätsel einer Woche an ihrem Tag.',
    'regular.title': 'Stammgast', 'regular.text': 'Löse {n} Tagesrätsel.',
    'week-complete.title': 'Woche geschafft', 'week-complete.text': 'Löse alle sieben Tagesrätsel von {n} Wochen, an jedem Tag.',
    'week-complete.text1': 'Löse alle sieben Tagesrätsel einer Woche, an jedem Tag.',
    'sunday-best.title': 'Sonntagsstaat', 'sunday-best.text': 'Löse {n} Sonntagsrätsel, den großen Raum der Woche.',
    'sunday-best.text1': 'Löse ein Sonntagsrätsel, den großen Raum der Woche.',
    'architect.title': 'Architekt', 'architect.text': 'Baue im Editor {n} Level mit Lösung.', 'architect.text1': 'Baue im Editor ein Level mit Lösung.',
    'published.title': 'Veröffentlicht', 'published.text': 'Teile {n} deiner Level.', 'published.text1': 'Teile eines deiner Level.',
    'crowd-pleaser.title': 'Publikumsliebling', 'crowd-pleaser.text': '{n} andere Spieler lösen eines deiner geteilten Level.',
    'critics-choice.title': 'Von der Kritik gelobt', 'critics-choice.text': 'Eines deiner geteilten Level bekommt {n} Bewertungen mit im Schnitt 4 Sternen oder mehr.',
    'tourist.title': 'Tourist', 'tourist.text': 'Löse {n} Level, die andere Spieler geteilt haben.', 'tourist.text1': 'Löse ein Level, das ein anderer Spieler geteilt hat.',
    'critic.title': 'Kritiker', 'critic.text': 'Bewerte {n} Level.',
    'tile.text': 'Löse {n} Level mit {tile}.',
    'with.color': 'farbigen Kisten', 'with.ice': 'Eis', 'with.arrow': 'Einbahn-Sperren', 'with.tele': 'Teleportern', 'with.hole': 'Löchern', 'with.door': 'Türen', 'with.fence': 'Stufen', 'with.sticky': 'Klebezielen', 'with.laser': 'Lasern', 'with.invdoor': 'umgekehrten Türen', 'with.alldoor': 'Mehrplatten-Türen', 'with.paint': 'Farbe', 'with.key': 'Schlüsseln und Schlössern', 'with.exit': 'einem Ausgang', 'with.belt': 'Förderbändern', 'with.deflect': 'Umlenkern', 'with.btele': 'Kisten-Teleportern', 'with.crumble': 'Bröckelboden', 'with.latch': 'Einrastschaltern', 'with.pull': 'Magneten',
    'tile.color': 'Farbsortierer', 'tile.ice': 'Eiskunstläufer', 'tile.arrow': 'Einbahnstraße', 'tile.tele': 'Beam mich hoch',
    'tile.hole': 'Vorsicht, Lücke', 'tile.door': 'Torwächter', 'tile.fence': 'Schritt für Schritt', 'tile.sticky': 'Klebrige Finger',
    'tile.laser': 'Lasertänzer', 'tile.invdoor': 'Verkehrte Welt', 'tile.alldoor': 'Alle zusammen', 'tile.paint': 'Malermeister',
    'tile.key': 'Schlüsseldienst', 'tile.exit': 'Notausgang', 'tile.belt': 'Fließbandprofi', 'tile.deflect': 'Über Bande',
    'tile.btele': 'Kistenexpress', 'tile.crumble': 'Leichtfüßig', 'tile.latch': 'Schaltmeister', 'tile.pull': 'Anziehende Persönlichkeit',
  },
});

const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);
const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
/** Bronze, silver and gold at these goals; fewer numbers: the first medals only. */
/** The tier of Medium levels (Easy is 1). */
const MEDIUM = 2;
const tiers = (...goals: number[]) => goals.map((goal, i) => ({ medal: MEDALS[i], goal }));
const gold = (goal: number) => [{ medal: 'gold' as const, goal }];

type Spec = { name: string; group: string; icon: string; tiers: Def['tiers']; hidden?: boolean };

function def(s: Spec): Def {
  return {
    id: 'crates.' + s.name, game: 'crates', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    // a separate text for a goal of one reads better ("your first ...") where there is one
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}

/** The special tiles, each with an achievement of its own (in the order of the campaign's chapters). */
export const TILES: { mech: string; icon: string }[] = [
  { mech: 'color', icon: 'palette' }, { mech: 'ice', icon: 'snowflake' }, { mech: 'arrow', icon: 'arrow-right' },
  { mech: 'tele', icon: 'orbit' }, { mech: 'hole', icon: 'circle-dashed' }, { mech: 'door', icon: 'door-open' },
  { mech: 'fence', icon: 'fence' }, { mech: 'sticky', icon: 'sticker' }, { mech: 'laser', icon: 'zap' },
  { mech: 'invdoor', icon: 'door-closed' }, { mech: 'alldoor', icon: 'door-closed' }, { mech: 'paint', icon: 'paintbrush' },
  { mech: 'key', icon: 'key-round' }, { mech: 'exit', icon: 'log-out' }, { mech: 'belt', icon: 'move-right' },
  { mech: 'deflect', icon: 'corner-down-right' }, { mech: 'btele', icon: 'package' }, { mech: 'crumble', icon: 'construction' },
  { mech: 'latch', icon: 'toggle-right' }, { mech: 'pull', icon: 'magnet' },
];

export const DEFS: Def[] = [
  def({ name: 'first-push', group: 'progress', icon: 'footprints', tiers: tiers(1) }),
  def({ name: 'career', group: 'progress', icon: 'package', tiers: tiers(50, 250, 700) }),
  def({ name: 'master-class', group: 'progress', icon: 'mountain', tiers: tiers(1, 25, 100) }),
  def({ name: 'starry-night', group: 'progress', icon: 'star', tiers: tiers(50, 250, 700) }),
  def({ name: 'all-tiles', group: 'progress', icon: 'shuffle', tiers: tiers(5, 12, 20) }),

  def({ name: 'steady-hands', group: 'skill', icon: 'badge-check', tiers: tiers(1, 50, 250) }),
  def({ name: 'perfectionist', group: 'skill', icon: 'badge-star', tiers: tiers(1, 25, 100) }),
  def({ name: 'impossible', group: 'skill', icon: 'gem', tiers: gold(600) }),
  def({ name: 'outsmarted', group: 'skill', icon: 'brain', tiers: gold(1), hidden: true }),
  def({ name: 'on-a-roll', group: 'skill', icon: 'flame', tiers: tiers(5, 10, 25) }),
  def({ name: 'no-help', group: 'skill', icon: 'lightbulb-off', tiers: tiers(10, 50, 150) }),
  def({ name: 'clean-master', group: 'skill', icon: 'sparkles', tiers: tiers(1, 10, 50) }),

  ...TILES.map(({ mech, icon }): Def => ({
    id: 'crates.tile-' + mech, game: 'crates', group: 'tiles', icon, tiers: tiers(3, 10, 20),
    title: () => t('tile.' + mech), text: (n) => t('tile.text', { n: fmt(n), tile: t('with.' + mech) }),
  })),

  def({ name: 'frequent-flyer', group: 'tricks', icon: 'rocket', tiers: tiers(25, 150, 500) }),
  def({ name: 'bridge-builder', group: 'tricks', icon: 'bridge', tiers: tiers(10, 50, 120) }),
  def({ name: 'lockpick', group: 'tricks', icon: 'lock', tiers: tiers(5, 15, 35) }),
  def({ name: 'long-slide', group: 'tricks', icon: 'snowflake', tiers: tiers(3, 5, 6) }),
  def({ name: 'repaint', group: 'tricks', icon: 'paintbrush', tiers: tiers(2, 3, 4) }),
  def({ name: 'doorman', group: 'tricks', icon: 'door-open', tiers: tiers(25, 100, 400) }),
  def({ name: 'dont-panic', group: 'tricks', icon: 'shield-check', tiers: tiers(1, 5, 20) }),

  def({ name: 'second-thoughts', group: 'fun', icon: 'undo-2', tiers: tiers(100, 500, 2500) }),
  def({ name: 'stubborn', group: 'fun', icon: 'rotate-ccw', tiers: tiers(10, 25, 50) }),
  def({ name: 'scenic-route', group: 'fun', icon: 'map', tiers: tiers(1), hidden: true }),
  def({ name: 'night-shift', group: 'fun', icon: 'moon', tiers: tiers(1, 10, 50), hidden: true }),

  def({ name: 'infinite', group: 'endless', icon: 'infinity', tiers: tiers(10, 100, 500) }),
  def({ name: 'kitchen-sink', group: 'endless', icon: 'wand-sparkles', tiers: tiers(2, 3, 4) }),
  def({ name: 'endless-master', group: 'endless', icon: 'crown', tiers: tiers(1, 10, 50) }),

  def({ name: 'punctual', group: 'daily', icon: 'clock', tiers: tiers(7, 30, 100) }),
  def({ name: 'daily-habit', group: 'daily', icon: 'flame', tiers: tiers(3, 7, 30) }),
  def({ name: 'perfect-week', group: 'daily', icon: 'medal', tiers: tiers(1, 4, 12) }),
  def({ name: 'regular', group: 'daily', icon: 'calendar-days', tiers: tiers(10, 50, 150) }),
  def({ name: 'week-complete', group: 'daily', icon: 'circle-check', tiers: tiers(1, 5, 15) }),
  def({ name: 'sunday-best', group: 'daily', icon: 'award', tiers: tiers(1, 5, 20) }),

  def({ name: 'architect', group: 'workshop', icon: 'hammer', tiers: tiers(1, 5, 20) }),
  def({ name: 'published', group: 'workshop', icon: 'share-2', tiers: tiers(1, 3, 10) }),
  def({ name: 'crowd-pleaser', group: 'workshop', icon: 'users-round', tiers: tiers(3, 10, 25) }),
  def({ name: 'critics-choice', group: 'workshop', icon: 'thumbs-up', tiers: tiers(3, 10, 25) }),
  def({ name: 'tourist', group: 'workshop', icon: 'compass', tiers: tiers(1, 10, 50) }),
  def({ name: 'critic', group: 'workshop', icon: 'heart', tiers: tiers(10, 50, 200) }),
];

export const GROUPS = ['progress', 'skill', 'tiles', 'tricks', 'fun', 'endless', 'daily', 'workshop'].map((id) => ({ id, title: () => t('g.' + id), short: () => { const s = t('gs.' + id); return s === 'gs.' + id ? t('g.' + id) : s; } }));

/** The counters a level on screen raises (C) and the facts of this device kept as counters (for the other devices). */
export const C = {
  flawlessStreak: 'crates.flawless-streak',
  noHelpStreak: 'crates.no-help-streak',
  cleanMaster: 'crates.clean-master',
  teleport: 'crates.teleport',
  fill: 'crates.fill',
  lock: 'crates.lock',
  slide: 'crates.slide',
  repaint: 'crates.repaint',
  door: 'crates.door',
  dontPanic: 'crates.dont-panic',
  undo: 'crates.undo',
  stubborn: 'crates.stubborn',
  scenic: 'crates.scenic',
  night: 'crates.night',
  endless: 'crates.endless',
  endlessTiles: 'crates.endless-tiles',
  endlessMaster: 'crates.endless-master',
  rated: 'crates.rated',
} as const;

const MAX = new Set<string>([C.flawlessStreak, C.noHelpStreak, C.slide, C.repaint, C.stubborn, C.endlessTiles]);
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: MAX.has(name) ? 'max' : 'sum' }));

const DAILY = /^daily-(\d{4}-\d{2}-\d{2})$/;

/**
 * The daily challenges' values, from the saved results alone: a challenge's id holds its date, so the values need not
 * wait for the list of challenges, and what was solved on another device counts at once. A tip counts as solved, as for
 * on time; an on-time mark counts as solved even before its result came in.
 */
export function dailyValues(s: { best: Record<string, number>; assisted: Record<string, number>; onTime: Record<string, boolean> }): Record<string, number> {
  const days = (ids: string[]) => {
    const out = new Set<number>();
    for (const id of ids) {
      const date = DAILY.exec(id)?.[1];
      const n = date == null ? null : dayNumber(date);
      if (n != null) out.add(n);
    }
    return out;
  };
  const onTimeIds = Object.keys(s.onTime).filter((id) => s.onTime[id] === true);
  const onTime = days(onTimeIds);
  const solved = days([...Object.keys(s.best), ...Object.keys(s.assisted), ...onTimeIds]);
  const weekday = (d: number) => ((d % 7) + 7) % 7; // day 0, 2024-01-01, is a Monday: 0 Monday … 6 Sunday
  /** Weeks, Monday to Sunday, with all seven days in the set. */
  const weeks = (set: Set<number>) => [...set].filter((d) => weekday(d) === 0 && [1, 2, 3, 4, 5, 6].every((i) => set.has(d + i))).length;
  let run = 0, longest = 0;
  for (const d of [...onTime].sort((a, b) => a - b)) {
    run = onTime.has(d - 1) ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return {
    'crates.punctual': onTime.size,
    'crates.daily-habit': longest,
    'crates.perfect-week': weeks(onTime),
    'crates.regular': solved.size,
    'crates.week-complete': weeks(solved),
    'crates.sunday-best': [...solved].filter((d) => weekday(d) === 6).length,
  };
}

/** Where the values come from; replaceable in tests. */
export type World = {
  save: Save;
  campaign: () => Promise<LevelDef[]>;
  endless: () => LevelDef[];
  mine: () => { check?: { status: string }; copied?: boolean; publishedAt?: string; id: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string; par: number; tier: number; mech: string[] }[];
  rated: () => number;
};

const defaultWorld = (): World => ({
  save: defaultSave,
  campaign: loadCampaign,
  endless: () => endless.page(0, endless.count()),
  mine: () => mine.list(),
  owns: (id) => mine.owns(id),
  shared: () => sharedLevels(),
  rated: ratedCount,
});

export function cratesSource(world: World = defaultWorld()): Source {
  let campaign: LevelDef[] = [];
  return {
    game: 'crates',
    defs: DEFS,
    counters: COUNTERS,
    groups: GROUPS,
    ready: () => world.campaign().then((c) => { campaign = c; }),
    values(ctx: Context) {
      const s = world.save.snapshot();
      const solved = (id: string) => s.best[id] != null || s.assisted[id] != null;
      const v: Record<string, number> = {};
      const tiles = new Set<string>();
      const perTile: Record<string, number> = {};
      const par = new Map<string, number>();
      const tier = new Map<string, number>();
      const count = (l: { mech: string[] }) => {
        for (const m of l.mech) {
          tiles.add(m);
          perTile[m] = (perTile[m] ?? 0) + 1;
        }
      };

      let career = 0, master = 0, starry = 0;
      for (const l of campaign) {
        par.set(l.id, l.par);
        tier.set(l.id, l.tier);
        if (!solved(l.id)) continue;
        career++;
        count(l);
        const best = s.best[l.id];
        if (best == null) continue;
        if (l.tier >= 5) master++;
        if (starsFor(best, l.par) === 3) starry++;
      }

      // Endless levels live on this device only: what it knows is kept as its counters, the other devices add theirs
      let endlessSolved = 0, endlessMaster = 0, endlessTiles = 0;
      for (const l of world.endless()) {
        par.set(l.id, l.par);
        tier.set(l.id, l.tier);
        if (!solved(l.id)) continue;
        endlessSolved++;
        count(l);
        if (l.tier >= 5) endlessMaster++;
        endlessTiles = Math.max(endlessTiles, l.mech.length);
      }
      ctx.raise(C.endless, endlessSolved);
      ctx.raise(C.endlessMaster, endlessMaster);
      ctx.raise(C.endlessTiles, endlessTiles);
      ctx.raise(C.rated, world.rated());

      // levels players built count only for the Workshop's own achievements (Tourist here), never for the others
      const built = new Set<string>();
      let tourist = 0;
      for (const l of world.shared()) {
        built.add(l.id);
        if (!solved(l.id) || world.owns(l.id)) continue;
        tourist++;
      }
      const official = (id: string) => !built.has(id) && !world.owns(id);

      const ids = new Set([...Object.keys(s.best), ...Object.keys(s.assisted)].filter(official));
      let outsmarted = 0;
      for (const [id, best] of Object.entries(s.best)) {
        if (!official(id)) continue;
        const p = par.get(id);
        if (p != null && p > 0 && best < p) outsmarted++;
      }
      // the badges on Easy levels come too readily (the first level gives all three): only Medium and up count, of the
      // levels known here; The Impossible counts every level
      const badges = (b: Record<string, boolean>) => Object.keys(b).filter((id) => b[id] && s.best[id] != null && official(id));
      const medium = (id: string) => (tier.get(id) ?? 0) >= MEDIUM;
      const optimal = badges(s.optimal);
      const flawless = badges(s.flawless).filter(medium).length;
      const own = world.mine().filter((l) => !l.copied);

      Object.assign(v, {
        'crates.first-push': ids.size,
        'crates.career': career,
        'crates.master-class': master,
        'crates.starry-night': starry,
        'crates.all-tiles': tiles.size,
        'crates.steady-hands': flawless,
        'crates.perfectionist': optimal.filter(medium).length,
        'crates.impossible': optimal.length,
        'crates.outsmarted': outsmarted,
        'crates.on-a-roll': ctx.counter(C.flawlessStreak),
        'crates.no-help': ctx.counter(C.noHelpStreak),
        'crates.clean-master': ctx.counter(C.cleanMaster),
        'crates.frequent-flyer': ctx.counter(C.teleport),
        'crates.bridge-builder': ctx.counter(C.fill),
        'crates.lockpick': ctx.counter(C.lock),
        'crates.long-slide': ctx.counter(C.slide),
        'crates.repaint': ctx.counter(C.repaint),
        'crates.doorman': ctx.counter(C.door),
        'crates.dont-panic': ctx.counter(C.dontPanic),
        'crates.second-thoughts': ctx.counter(C.undo),
        'crates.stubborn': ctx.counter(C.stubborn),
        'crates.scenic-route': ctx.counter(C.scenic),
        'crates.night-shift': ctx.counter(C.night),
        'crates.infinite': ctx.counter(C.endless),
        'crates.kitchen-sink': ctx.counter(C.endlessTiles),
        'crates.endless-master': ctx.counter(C.endlessMaster),
        'crates.architect': own.filter((l) => l.check?.status === 'ok').length,
        'crates.published': own.filter((l) => l.publishedAt).length,
        'crates.crowd-pleaser': ctx.community.solvers,
        'crates.critics-choice': ctx.community.liked,
        'crates.tourist': tourist,
        ...dailyValues(s),
        'crates.critic': ctx.counter(C.rated),
      });
      for (const { mech } of TILES) v['crates.tile-' + mech] = perTile[mech] ?? 0;
      return v;
    },
  };
}

/**
 * What one level on screen counts for the achievements. A new instance per level; start() begins each attempt, and the
 * attempts given up on count towards Stubborn until the level is solved.
 */
export function createAttemptTracker(L: any, store: Achievements = defaultStore) {
  let restarts = 0;
  let moved = false, won = false;
  let stuckSeen = false;
  // Repaint Job: per box (by the cell it stands on) how often it was painted in this attempt; one entry per move, for undo
  let paints = new Map<number, number>();
  const history: Map<number, number>[] = [];
  /** Follows a move's box and its paint; tells how often it is painted now. */
  const paint = (ev: any): number => {
    history.push(paints);
    const box = ev.box;
    if (!box) return 0;
    const n = (paints.get(box.from) ?? 0) + (ev.paint ? 1 : 0);
    if (box.from !== box.to || ev.paint) {
      paints = new Map(paints);
      paints.delete(box.from);
      if (!box.consumed && n) paints.set(box.to, n);
    }
    return n;
  };

  return {
    /** A move was made; ev is the engine's event (core/engine.js step). */
    move(ev: any) {
      moved = true;
      const painted = paint(ev);
      if (ev.teleport || ev.btele) store.bump(C.teleport);
      if (ev.fill) store.bump(C.fill);
      if (ev.lock) store.bump(C.lock);
      if (Array.isArray(ev.path) && ev.path.some((c: number) => L.kind[c] === K.DOOR)) store.bump(C.door);
      const box = ev.box;
      if (box && !ev.pull) store.raise(C.slide, box.path.length - 1 + (box.jump >= 0 ? 1 : 0));
      if (box && ev.paint) store.raise(C.repaint, painted);
    },
    undo(steps = 1) {
      for (let i = 0; i < steps && history.length; i++) paints = history.pop()!;
      store.bump(C.undo, steps);
    },
    /** A new attempt: the first one, a restart, or playing again after a win. Only giving up on moves made counts. */
    start() {
      if (moved && !won) restarts++;
      moved = won = false;
      stuckSeen = false;
      paints = new Map();
      history.length = 0;
    },
    stuck() { stuckSeen = true; },
    /**
     * An attempt that was left in the middle goes on, after its moves `evs` (as `move` takes them): what they counted has
     * been counted, only how often each box is painted is worked out again.
     */
    resume(wasStuck: boolean, evs: any[] = []) { moved = true; stuckSeen = wasStuck; evs.forEach(paint); },
    wasStuck: () => stuckSeen,
    win(w: { def: LevelDef; moves: number; usedUndo: boolean; usedTip: boolean; flawless: boolean; hour?: number }) {
      const flawlessRun = w.flawless ? store.local(C.flawlessStreak) + 1 : 0;
      store.setLocal(C.flawlessStreak, flawlessRun);
      store.raise(C.flawlessStreak, flawlessRun);
      if (w.def.tier >= 3) {
        const run = w.usedTip ? 0 : store.local(C.noHelpStreak) + 1;
        store.setLocal(C.noHelpStreak, run);
        store.raise(C.noHelpStreak, run);
      }
      if (w.def.tier >= 5 && !w.usedTip && !w.usedUndo && !stuckSeen) store.bump(C.cleanMaster);
      if (stuckSeen) store.bump(C.dontPanic);
      won = true;
      store.raise(C.stubborn, restarts);
      if (w.def.par > 0 && w.moves >= 3 * starLimits(w.def.par).three) store.bump(C.scenic);
      if ((w.hour ?? new Date().getHours()) < 4) store.bump(C.night);
      restarts = 0;
    },
  };
}
