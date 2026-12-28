// Marbles' achievements: the list with its goals, how far the player is with each, and what a tap or a win counts for
// them (tapDone, undone). Most are worked out from the saved progress, so players earn what they already did; the rest
// count from now on (trays filled at once, a belt emptied, ...).
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder.
// Ids are 'marbles.<name>' and never change once shipped.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { FEATURES } from './core/features.js';
import { LEVELS, type MarblesLevel } from './levels';
import { endless } from './state/endless';
import { mine } from './state/mine';
import { save as defaultSave } from './state/save';
import { sharedLevels } from './state/shared';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.extras': 'Extras', 'g.tricks': 'Tricks', 'g.endless': 'Endless and Daily', 'g.workshop': 'Workshop', 'gs.endless': 'Endless',
    'first-box.title': 'Roll Out!', 'first-box.text': 'Solve your first level.',
    'campaign.title': 'Marble Run', 'campaign.text': 'Solve {n} levels of the campaign.',
    'starry.title': 'Star Sorter', 'starry.text': 'Earn 3 stars on {n} levels of the campaign, without a tip.',
    'master.title': 'Master of Marbles', 'master.text': 'Solve {n} Master levels without a tip.', 'master.text1': 'Solve a Master level without a tip.',
    'flawless.title': 'Smooth Operator', 'flawless.text': 'Earn the Flawless badge on {n} levels of Medium or harder.', 'flawless.text1': 'Earn the Flawless badge on a level of Medium or harder.',
    'optimal.title': 'Clear the Belt', 'optimal.text': 'Earn the Optimal badge on {n} levels of Medium or harder.', 'optimal.text1': 'Earn the Optimal badge on a level of Medium or harder.',
    'all-extras.title': 'Seen It All', 'all-extras.text': 'Solve levels with {n} different extras.',
    'x.text': 'Solve {n} levels with {x}.',
    'x.hidden': 'What’s in the Box?', 'x.feeder': 'Refill', 'x.veiled': 'Lifting the Veil', 'x.tied': 'Joined at the Hip', 'x.arrow': 'One Way', 'x.plate': 'Heavy Metal', 'x.tube': 'Double Trouble', 'x.chain': 'Unchained', 'x.coupled': 'Two of a Kind', 'x.chest': 'Treasure Hunter', 'x.crate': 'Unboxing', 'x.lock': 'Locksmith', 'x.bolt': 'Lightning Bolt', 'x.stack': 'Second Floor', 'x.gear': 'Merry-Go-Round', 'x.glass': 'Glass Cannon', 'x.geode': 'Rockhound', 'x.gate': 'Gatecrasher', 'x.chameleon': 'True Colours', 'x.big': 'Big Business', 'x.parcel': 'Special Delivery', 'x.mixed': 'Mixed Bag', 'x.moon': 'Over the Moon', 'x.roller': 'On a Roller', 'x.wool': 'Knit Picker', 'x.icy': 'Icebreaker', 'x.duo': 'Two-Tone', 'x.cat': 'Cat Nap',
    'n.hidden': 'mystery boxes', 'n.feeder': 'dispensers', 'n.veiled': 'mystery trays', 'n.tied': 'tied boxes', 'n.arrow': 'arrow boxes', 'n.plate': 'metal plates', 'n.tube': 'doublers', 'n.chain': 'chains', 'n.coupled': 'joined trays', 'n.chest': 'chests', 'n.crate': 'wooden crates', 'n.lock': 'locked trays', 'n.bolt': 'bolts', 'n.stack': 'double floors', 'n.gear': 'turntables', 'n.glass': 'glass', 'n.geode': 'geodes', 'n.gate': 'gates', 'n.chameleon': 'chameleons', 'n.big': 'big boxes', 'n.parcel': 'parcels', 'n.mixed': 'mixed boxes', 'n.moon': 'moons', 'n.roller': 'rollers', 'n.wool': 'wool', 'n.icy': 'frozen trays', 'n.duo': 'two-colour trays', 'n.cat': 'the cat',
    'cascade.title': 'Chain Reaction', 'cascade.text': 'Fill {n} trays with one box.',
    'sweep.title': 'Clean Sweep', 'sweep.text': 'Empty the belt completely {n} times.',
    'brink.title': 'Not One More', 'brink.text': 'Fill the belt to the very last place {n} times without it running over.', 'brink.text1': 'Fill the belt to the very last place without it running over.',
    'cat-person.title': 'Cat Person', 'cat-person.text': 'Pet the cat {n} times.', 'cat-person.text1': 'Pet the cat.',
    'rethink.title': 'Second Thoughts', 'rethink.text': 'Take back {n} boxes.',
    'endless.title': 'Never-ending Belt', 'endless.text': 'Solve {n} Endless levels.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Solve {n} Endless levels at Master.', 'endless-master.text1': 'Solve an Endless level at Master.',
    'punctual.title': 'On the Dot', 'punctual.text': 'Solve {n} daily challenges on their own day.',
    'regular.title': 'Daily Marbles', 'regular.text': 'Solve {n} daily challenges.',
    'builder.title': 'Machine Builder', 'builder.text': 'Build {n} levels in the editor that can be solved.', 'builder.text1': 'Build a level in the editor that can be solved.',
    'on-display.title': 'Open House', 'on-display.text': 'Share {n} of your levels.', 'on-display.text1': 'Share one of your levels.',
    'favourite.title': 'Crowd Favourite', 'favourite.text': '{n} other players solve one of your shared levels.',
    'explorer.title': 'Explorer', 'explorer.text': 'Solve {n} levels shared by other players.', 'explorer.text1': 'Solve a level shared by another player.',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.extras': 'Extras', 'g.tricks': 'Kniffe', 'g.endless': 'Endlos und Täglich', 'g.workshop': 'Werkstatt', 'gs.endless': 'Endlos',
    'first-box.title': 'Es rollt!', 'first-box.text': 'Löse dein erstes Level.',
    'campaign.title': 'Murmelbahn', 'campaign.text': 'Löse {n} Level der Kampagne.',
    'starry.title': 'Sternstunde', 'starry.text': 'Hole 3 Sterne in {n} Leveln der Kampagne, ohne Tipp.',
    'master.title': 'Murmelmeister', 'master.text': 'Löse {n} Meister-Level ohne Tipp.', 'master.text1': 'Löse ein Meister-Level ohne Tipp.',
    'flawless.title': 'Wie geschmiert', 'flawless.text': 'Hole das Abzeichen Makellos in {n} Leveln ab Mittel.', 'flawless.text1': 'Hole das Abzeichen Makellos in einem Level ab Mittel.',
    'optimal.title': 'Freie Bahn', 'optimal.text': 'Hole das Abzeichen Optimal in {n} Leveln ab Mittel.', 'optimal.text1': 'Hole das Abzeichen Optimal in einem Level ab Mittel.',
    'all-extras.title': 'Alles gesehen', 'all-extras.text': 'Löse Level mit {n} verschiedenen Extras.',
    'x.text': 'Löse {n} Level mit {x}.',
    'x.hidden': 'Wundertüte', 'x.feeder': 'Nachschub', 'x.veiled': 'Schleier gelüftet', 'x.tied': 'Unzertrennlich', 'x.arrow': 'Einbahnstraße', 'x.plate': 'Schwermetall', 'x.tube': 'Doppelt hält besser', 'x.chain': 'Entfesselt', 'x.coupled': 'Im Doppelpack', 'x.chest': 'Schatzsucher', 'x.crate': 'Ausgepackt', 'x.lock': 'Schlüsseldienst', 'x.bolt': 'Riegel vorgeschoben', 'x.stack': 'Zweiter Stock', 'x.gear': 'Karussell', 'x.glass': 'Scherben bringen Glück', 'x.geode': 'Steinsammler', 'x.gate': 'Offene Gitter', 'x.chameleon': 'Farbe bekennen', 'x.big': 'Großes Kaliber', 'x.parcel': 'Paketdienst', 'x.mixed': 'Bunte Mischung', 'x.moon': 'Mondsüchtig', 'x.roller': 'Aufgerollt', 'x.wool': 'Wollknäuel', 'x.icy': 'Eisbrecher', 'x.duo': 'Zweierlei', 'x.cat': 'Katzensprung',
    'n.hidden': 'geheimen Kisten', 'n.feeder': 'Spendern', 'n.veiled': 'geheimen Schalen', 'n.tied': 'verbundenen Kisten', 'n.arrow': 'Pfeilkisten', 'n.plate': 'Metallplatten', 'n.tube': 'Verdopplern', 'n.chain': 'Ketten', 'n.coupled': 'verbundenen Schalen', 'n.chest': 'Truhen', 'n.crate': 'Holzverschlägen', 'n.lock': 'verschlossenen Schalen', 'n.bolt': 'Riegeln', 'n.stack': 'doppelten Böden', 'n.gear': 'Drehtellern', 'n.glass': 'Glas', 'n.geode': 'Geoden', 'n.gate': 'Gittern', 'n.chameleon': 'Chamäleons', 'n.big': 'großen Kisten', 'n.parcel': 'Paketen', 'n.mixed': 'gemischten Kisten', 'n.moon': 'Monden', 'n.roller': 'Rollos', 'n.wool': 'Wolle', 'n.icy': 'gefrorenen Schalen', 'n.duo': 'zweifarbigen Schalen', 'n.cat': 'der Katze',
    'cascade.title': 'Kettenreaktion', 'cascade.text': 'Fülle mit einer einzigen Kiste {n} Schalen.',
    'sweep.title': 'Blitzblank', 'sweep.text': 'Räume das Band {n}-mal ganz leer.',
    'brink.title': 'Keine einzige mehr', 'brink.text': 'Fülle das Band {n}-mal bis auf den letzten Platz, ohne dass es überläuft.', 'brink.text1': 'Fülle das Band bis auf den letzten Platz, ohne dass es überläuft.',
    'cat-person.title': 'Katzenmensch', 'cat-person.text': 'Streichle die Katze {n} Mal.', 'cat-person.text1': 'Streichle die Katze.',
    'rethink.title': 'Kommando zurück', 'rethink.text': 'Nimm {n} Kisten zurück.',
    'endless.title': 'Endlosband', 'endless.text': 'Löse {n} Endlos-Level.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Löse {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Löse ein Endlos-Level der Stufe Meister.',
    'punctual.title': 'Pünktlich', 'punctual.text': 'Löse {n} Tagesrätsel an ihrem Tag.',
    'regular.title': 'Tägliche Murmeln', 'regular.text': 'Löse {n} Tagesrätsel.',
    'builder.title': 'Maschinenbauer', 'builder.text': 'Baue im Editor {n} Level, die lösbar sind.', 'builder.text1': 'Baue im Editor ein Level, das lösbar ist.',
    'on-display.title': 'Tag der offenen Tür', 'on-display.text': 'Teile {n} deiner Level.', 'on-display.text1': 'Teile eines deiner Level.',
    'favourite.title': 'Publikumsliebling', 'favourite.text': '{n} andere Spieler lösen eines deiner geteilten Level.',
    'explorer.title': 'Entdecker', 'explorer.text': 'Löse {n} Level, die andere Spieler geteilt haben.', 'explorer.text1': 'Löse ein Level, das ein anderer Spieler geteilt hat.',
  },
});

const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);
const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
const tiers = (...goals: number[]) => goals.map((goal, i) => ({ medal: MEDALS[i], goal }));

type Spec = { name: string; group: string; icon: string; tiers: Def['tiers']; hidden?: boolean };
function def(s: Spec): Def {
  return {
    id: 'marbles.' + s.name, game: 'marbles', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}

const ICONS: Record<string, string> = {
  hidden: 'circle-help', feeder: 'package-plus', veiled: 'eye-off', tied: 'link', arrow: 'move-right', plate: 'layers', tube: 'copy', chain: 'key-round', coupled: 'columns-2',
  chest: 'archive', crate: 'package', lock: 'lock', bolt: 'arrow-right-to-line', stack: 'layers-2', gear: 'cog', glass: 'square', geode: 'gem', gate: 'fence', chameleon: 'palette', big: 'package-plus', parcel: 'sticker',
  mixed: 'layout-grid', moon: 'moon', roller: 'scroll-text', wool: 'orbit', icy: 'snowflake', duo: 'sun-moon', cat: 'footprints',
};

export const DEFS: Def[] = [
  def({ name: 'first-box', group: 'progress', icon: 'circle-dot', tiers: tiers(1) }),
  def({ name: 'campaign', group: 'progress', icon: 'trophy', tiers: tiers(50, 250, 700) }),
  def({ name: 'starry', group: 'progress', icon: 'star', tiers: tiers(50, 250, 700) }),

  def({ name: 'master', group: 'skill', icon: 'medal', tiers: tiers(1, 25, 100) }),
  def({ name: 'flawless', group: 'skill', icon: 'badge-check', tiers: tiers(1, 50, 250) }),
  def({ name: 'optimal', group: 'skill', icon: 'badge-star', tiers: tiers(1, 25, 150) }),

  def({ name: 'all-extras', group: 'extras', icon: 'sparkles', tiers: tiers(5, 14, 28) }),
  ...FEATURES.map((f: string): Def => ({
    id: 'marbles.x-' + f, game: 'marbles', group: 'extras', icon: ICONS[f]!, tiers: tiers(5, 30, 100),
    title: () => t('x.' + f), text: (n) => t('x.text', { n: fmt(n), x: t('n.' + f) }),
  })),

  def({ name: 'cascade', group: 'tricks', icon: 'rocket', tiers: tiers(6, 9, 12) }),
  def({ name: 'sweep', group: 'tricks', icon: 'sparkles', tiers: tiers(10, 100, 500) }),
  def({ name: 'brink', group: 'tricks', icon: 'flame', tiers: tiers(1, 10, 50) }),
  def({ name: 'rethink', group: 'tricks', icon: 'undo-2', tiers: tiers(100, 500, 2500), hidden: true }),
  def({ name: 'cat-person', group: 'tricks', icon: 'heart', tiers: tiers(1, 25, 100), hidden: true }),

  def({ name: 'endless', group: 'endless', icon: 'infinity', tiers: tiers(10, 100, 500) }),
  def({ name: 'endless-master', group: 'endless', icon: 'crown', tiers: tiers(1, 10, 50) }),
  def({ name: 'punctual', group: 'endless', icon: 'shield-check', tiers: tiers(7, 30, 100) }),
  def({ name: 'regular', group: 'endless', icon: 'calendar-days', tiers: tiers(10, 50, 150) }),

  // the Workshop: the only achievements a level a player built counts for
  def({ name: 'builder', group: 'workshop', icon: 'hammer', tiers: tiers(1, 5, 20) }),
  def({ name: 'on-display', group: 'workshop', icon: 'share-2', tiers: tiers(1, 3, 10) }),
  def({ name: 'favourite', group: 'workshop', icon: 'users-round', tiers: tiers(3, 10, 25) }),
  def({ name: 'explorer', group: 'workshop', icon: 'compass', tiers: tiers(1, 10, 50) }),
];

export const GROUPS = ['progress', 'skill', 'extras', 'tricks', 'endless', 'workshop'].map((id) => ({ id, title: () => t('g.' + id), short: () => { const s = t('gs.' + id); return s === 'gs.' + id ? t('g.' + id) : s; } }));

/** The counters play raises (kept per device, added up or the largest over the devices). */
export const C = { cascade: 'marbles.cascade', sweep: 'marbles.sweep', brink: 'marbles.brink', undo: 'marbles.undo', pets: 'marbles.pets' } as const;
const MAX = new Set<string>([C.cascade]);
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: MAX.has(name) ? 'max' : 'sum' }));

/** Where the values come from; replaceable in tests. */
export type World = {
  save: { snapshot: () => { best: Record<string, number>; assisted: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean>; onTime: Record<string, boolean> }; starsOf: (lv: MarblesLevel) => number };
  campaign: () => MarblesLevel[];
  endless: () => MarblesLevel[];
  mine: () => { id: string; check?: { status: string }; copied?: boolean; publishedAt?: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string }[];
};
const defaultWorld = (): World => ({
  save: defaultSave, campaign: () => LEVELS, endless: () => endless.list(), mine: () => mine.list(), owns: (id) => mine.owns(id), shared: () => sharedLevels(),
});

export function marblesSource(world: World = defaultWorld()): Source {
  return {
    game: 'marbles', defs: DEFS, counters: COUNTERS, groups: GROUPS,
    ready: () => Promise.resolve(),
    values(ctx: Context) {
      const s = world.save.snapshot(), clean = (id: string) => s.best[id] != null, won = (id: string) => clean(id) || s.assisted[id] != null;
      const v: Record<string, number> = {}, campaign = world.campaign(), endlessLevels = world.endless(), per: Record<string, number> = {};
      const count = <T>(list: T[], is: (x: T) => boolean) => list.filter(is).length;
      const all = [...campaign, ...endlessLevels];
      for (const l of all) if (won(l.id)) for (const f of l.features) per[f] = (per[f] ?? 0) + 1;
      v['marbles.campaign'] = count(campaign, (l) => won(l.id));
      v['marbles.starry'] = count(campaign, (l) => clean(l.id) && world.save.starsOf(l) >= 3);
      v['marbles.master'] = count(all, (l) => l.tier >= 5 && clean(l.id));
      v['marbles.flawless'] = count(all, (l) => l.tier >= 2 && !!s.flawless[l.id]);
      v['marbles.optimal'] = count(all, (l) => l.tier >= 2 && !!s.optimal[l.id]);
      for (const f of FEATURES) v['marbles.x-' + f] = per[f] ?? 0;
      v['marbles.all-extras'] = Object.keys(per).length;
      v['marbles.endless'] = count(endlessLevels, (l) => won(l.id));
      v['marbles.endless-master'] = count(endlessLevels, (l) => l.tier >= 5 && won(l.id));
      // a challenge's id holds its date (core/server.js), so the challenges themselves need not be loaded; an on-time mark
      // counts as solved even before its result came in
      const daily = (o: object) => Object.keys(o).filter((id) => id.startsWith('mdaily-'));
      const onTime = daily(s.onTime).filter((id) => s.onTime[id]);
      v['marbles.punctual'] = onTime.length;
      v['marbles.regular'] = new Set([...daily(s.best), ...daily(s.assisted), ...onTime]).size;
      const holidays = new Set([...Object.keys(s.best), ...Object.keys(s.assisted)].filter((id) => id.startsWith('mholiday-'))).size;
      v['marbles.first-box'] = v['marbles.campaign'] + v['marbles.endless'] + v['marbles.regular'] + holidays;
      const own = world.mine().filter((l) => !l.copied);
      v['marbles.builder'] = own.filter((l) => l.check?.status === 'ok').length;
      v['marbles.on-display'] = own.filter((l) => l.publishedAt).length;
      v['marbles.favourite'] = ctx.community.marblesSolvers ?? 0;
      v['marbles.explorer'] = world.shared().filter((l) => won(l.id) && !world.owns(l.id)).length;
      for (const name of Object.values(C)) v[name] = ctx.counter(name);
      v['marbles.rethink'] = ctx.counter(C.undo);
      v['marbles.cat-person'] = ctx.counter(C.pets);
      return v;
    },
  };
}

/** What one tap counts for: `trays`: how many were filled by it; `emptied`: the belt had marbles and has none now; `full`: it is full to the last place, and did not run over. */
export function tapDone(m: { trays: number; emptied: boolean; full: boolean }, store: Achievements = defaultStore) {
  if (m.trays > 1) store.raise(C.cascade, m.trays);
  if (m.emptied) store.bump(C.sweep);
  if (m.full) store.bump(C.brink);
}

export const undone = (taps: number, store: Achievements = defaultStore) => store.bump(C.undo, taps);
/** The cat was stroked, once for each time a hand is laid on it. */
export const petted = (store: Achievements = defaultStore) => store.bump(C.pets);
