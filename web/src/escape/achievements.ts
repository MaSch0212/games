// Escape's achievements: the list with its goals, how far the player is with each, and what a move or a win counts for
// them (moveDone, undone). Most are worked out from the saved progress, so players earn what they already did; the rest
// count from now on (long ways, blocks out in a row, ...).
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder.
// Ids are 'escape.<name>' and never change once shipped.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { FEATURES } from './core/features.js';
import type { Happened } from './core/types';
import { LEVELS, type EscapeLevel } from './levels';
import { endless } from './state/endless';
import { mine } from './state/mine';
import { save as defaultSave } from './state/save';
import { sharedLevels } from './state/shared';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.extras': 'Extras', 'g.tricks': 'Tricks', 'g.endless': 'Endless and Daily', 'g.workshop': 'Workshop', 'gs.endless': 'Endless',
    'first-out.title': 'First One Out', 'first-out.text': 'Solve your first level.',
    'campaign.title': 'Escape Artist', 'campaign.text': 'Solve {n} levels of the campaign.',
    'starry.title': 'Starry Exit', 'starry.text': 'Earn 3 stars on {n} levels of the campaign, without a tip.',
    'master.title': 'Master of Escape', 'master.text': 'Solve {n} Master levels without a tip.', 'master.text1': 'Solve a Master level without a tip.',
    'flawless.title': 'Smooth Mover', 'flawless.text': 'Earn the Flawless badge on {n} levels of Medium or harder.', 'flawless.text1': 'Earn the Flawless badge on a level of Medium or harder.',
    'optimal.title': 'Shortest Way Out', 'optimal.text': 'Earn the Optimal badge on {n} levels of Medium or harder.', 'optimal.text1': 'Earn the Optimal badge on a level of Medium or harder.',
    'all-extras.title': 'Seen It All', 'all-extras.text': 'Solve levels with {n} different extras.',
    'x.text': 'Solve {n} levels with {x}.',
    'x.stone': 'Stone Age', 'x.arrow': 'One Way', 'x.ice': 'Thaw', 'x.layer': 'Under the Skin', 'x.crate': 'Unboxing', 'x.lock': 'Locksmith', 'x.shutter': 'Closing Time', 'x.frost': 'Icebreaker', 'x.mat': 'Red Carpet', 'x.latch': 'Open Sesame', 'x.change': 'Changeable', 'x.paint': 'Fresh Paint', 'x.count': 'Guest List', 'x.fuse': 'Bomb Squad',
    'n.stone': 'stones', 'n.arrow': 'arrow blocks', 'n.ice': 'ice', 'n.layer': 'blocks with two colours', 'n.crate': 'crates', 'n.lock': 'keys and locks', 'n.shutter': 'shutters', 'n.frost': 'frozen exits', 'n.mat': 'carpets', 'n.latch': 'locked exits', 'n.change': 'changing exits', 'n.paint': 'paint', 'n.count': 'numbered exits', 'n.fuse': 'bombs',
    'long-way.title': 'The Long Way Round', 'long-way.text': 'Move a block {n} squares with one drag.',
    'rush.title': 'Everybody Out', 'rush.text': 'Let {n} blocks leave with moves in a row.',
    'last-second.title': 'Last Second', 'last-second.text': 'Get {n} blocks with a bomb out with their last move.', 'last-second.text1': 'Get a block with a bomb out with its last move.',
    'rethink.title': 'Second Thoughts', 'rethink.text': 'Undo {n} moves.',
    'endless.title': 'No Way Out', 'endless.text': 'Solve {n} Endless levels.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Solve {n} Endless levels at Master.', 'endless-master.text1': 'Solve an Endless level at Master.',
    'punctual.title': 'Right on Time', 'punctual.text': 'Solve {n} daily challenges on their own day.',
    'regular.title': 'Daily Escape', 'regular.text': 'Solve {n} daily challenges.',
    'builder.title': 'Architect', 'builder.text': 'Build {n} levels in the editor that can be solved.', 'builder.text1': 'Build a level in the editor that can be solved.',
    'on-display.title': 'Open House', 'on-display.text': 'Share {n} of your levels.', 'on-display.text1': 'Share one of your levels.',
    'favourite.title': 'Crowd Favourite', 'favourite.text': '{n} other players solve one of your shared levels.',
    'explorer.title': 'Explorer', 'explorer.text': 'Solve {n} levels shared by other players.', 'explorer.text1': 'Solve a level shared by another player.',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.extras': 'Extras', 'g.tricks': 'Kniffe', 'g.endless': 'Endlos und Täglich', 'g.workshop': 'Werkstatt', 'gs.endless': 'Endlos',
    'first-out.title': 'Der Erste ist draußen', 'first-out.text': 'Löse dein erstes Level.',
    'campaign.title': 'Entfesselungskünstler', 'campaign.text': 'Löse {n} Level der Kampagne.',
    'starry.title': 'Sternstunde', 'starry.text': 'Hole 3 Sterne in {n} Leveln der Kampagne, ohne Tipp.',
    'master.title': 'Ausbruchsmeister', 'master.text': 'Löse {n} Meister-Level ohne Tipp.', 'master.text1': 'Löse ein Meister-Level ohne Tipp.',
    'flawless.title': 'Wie geschmiert', 'flawless.text': 'Hole das Abzeichen Makellos in {n} Leveln ab Mittel.', 'flawless.text1': 'Hole das Abzeichen Makellos in einem Level ab Mittel.',
    'optimal.title': 'Der kürzeste Weg', 'optimal.text': 'Hole das Abzeichen Optimal in {n} Leveln ab Mittel.', 'optimal.text1': 'Hole das Abzeichen Optimal in einem Level ab Mittel.',
    'all-extras.title': 'Alles gesehen', 'all-extras.text': 'Löse Level mit {n} verschiedenen Extras.',
    'x.text': 'Löse {n} Level mit {x}.',
    'x.stone': 'Steinzeit', 'x.arrow': 'Einbahnstraße', 'x.ice': 'Tauwetter', 'x.layer': 'Unter der Haut', 'x.crate': 'Ausgepackt', 'x.lock': 'Schlüsseldienst', 'x.shutter': 'Ladenschluss', 'x.frost': 'Eisbrecher', 'x.mat': 'Roter Teppich', 'x.latch': 'Sesam, öffne dich', 'x.change': 'Wechselhaft', 'x.paint': 'Frisch gestrichen', 'x.count': 'Gästeliste', 'x.fuse': 'Bombenräumer',
    'n.stone': 'Steinen', 'n.arrow': 'Pfeilblöcken', 'n.ice': 'Eis', 'n.layer': 'Blöcken mit zwei Farben', 'n.crate': 'Kisten', 'n.lock': 'Schlüsseln und Schlössern', 'n.shutter': 'Rolltoren', 'n.frost': 'gefrorenen Ausgängen', 'n.mat': 'Teppichen', 'n.latch': 'verschlossenen Ausgängen', 'n.change': 'wechselnden Ausgängen', 'n.paint': 'Farbklecksen', 'n.count': 'Ausgängen mit Zahl', 'n.fuse': 'Bomben',
    'long-way.title': 'Außen herum', 'long-way.text': 'Bewege einen Block mit einem Zug {n} Kästchen weit.',
    'rush.title': 'Alle raus', 'rush.text': 'Bring mit Zügen in Folge {n} Blöcke hinaus.',
    'last-second.title': 'In letzter Sekunde', 'last-second.text': 'Bring {n} Blöcke mit Bombe mit ihrem letzten Zug hinaus.', 'last-second.text1': 'Bring einen Block mit Bombe mit seinem letzten Zug hinaus.',
    'rethink.title': 'Kommando zurück', 'rethink.text': 'Mache {n} Züge rückgängig.',
    'endless.title': 'Kein Entkommen', 'endless.text': 'Löse {n} Endlos-Level.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Löse {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Löse ein Endlos-Level der Stufe Meister.',
    'punctual.title': 'Pünktlich', 'punctual.text': 'Löse {n} Tagesrätsel an ihrem Tag.',
    'regular.title': 'Täglich entkommen', 'regular.text': 'Löse {n} Tagesrätsel.',
    'builder.title': 'Architekt', 'builder.text': 'Baue im Editor {n} Level, die lösbar sind.', 'builder.text1': 'Baue im Editor ein Level, das lösbar ist.',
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
    id: 'escape.' + s.name, game: 'escape', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}

const ICONS: Record<string, string> = {
  stone: 'mountain', arrow: 'move-right', ice: 'snowflake', layer: 'orbit', crate: 'package', lock: 'key-round', shutter: 'door-closed', frost: 'construction',
  mat: 'layout-grid', latch: 'lock', change: 'shuffle', paint: 'paintbrush', count: 'circle-dashed', fuse: 'flame',
};

export const DEFS: Def[] = [
  def({ name: 'first-out', group: 'progress', icon: 'door-open', tiers: tiers(1) }),
  def({ name: 'campaign', group: 'progress', icon: 'trophy', tiers: tiers(50, 250, 700) }),
  def({ name: 'starry', group: 'progress', icon: 'star', tiers: tiers(50, 250, 700) }),

  def({ name: 'master', group: 'skill', icon: 'medal', tiers: tiers(1, 25, 100) }),
  def({ name: 'flawless', group: 'skill', icon: 'badge-check', tiers: tiers(1, 50, 250) }),
  def({ name: 'optimal', group: 'skill', icon: 'badge-star', tiers: tiers(1, 25, 150) }),

  def({ name: 'all-extras', group: 'extras', icon: 'sparkles', tiers: tiers(4, 9, 14) }),
  ...FEATURES.map((f: string): Def => ({
    id: 'escape.x-' + f, game: 'escape', group: 'extras', icon: ICONS[f]!, tiers: tiers(5, 30, 100),
    title: () => t('x.' + f), text: (n) => t('x.text', { n: fmt(n), x: t('n.' + f) }),
  })),

  def({ name: 'long-way', group: 'tricks', icon: 'route', tiers: tiers(8, 12, 18) }),
  def({ name: 'rush', group: 'tricks', icon: 'rocket', tiers: tiers(4, 7, 10) }),
  def({ name: 'last-second', group: 'tricks', icon: 'clock', tiers: tiers(1, 10, 50) }),
  def({ name: 'rethink', group: 'tricks', icon: 'undo-2', tiers: tiers(100, 500, 2500), hidden: true }),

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
export const C = { longWay: 'escape.long-way', rush: 'escape.rush', lastSecond: 'escape.last-second', undo: 'escape.undo' } as const;
const MAX = new Set<string>([C.longWay, C.rush]);
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: MAX.has(name) ? 'max' : 'sum' }));

/** Where the values come from; replaceable in tests. */
export type World = {
  save: { snapshot: () => { best: Record<string, number>; assisted: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean>; onTime: Record<string, boolean> }; starsOf: (lv: EscapeLevel) => number };
  campaign: () => EscapeLevel[];
  endless: () => EscapeLevel[];
  mine: () => { id: string; check?: { status: string }; copied?: boolean; publishedAt?: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string }[];
};
const defaultWorld = (): World => ({
  save: defaultSave, campaign: () => LEVELS, endless: () => endless.list(), mine: () => mine.list(), owns: (id) => mine.owns(id), shared: () => sharedLevels(),
});

export function escapeSource(world: World = defaultWorld()): Source {
  return {
    game: 'escape', defs: DEFS, counters: COUNTERS, groups: GROUPS,
    ready: () => Promise.resolve(),
    values(ctx: Context) {
      const s = world.save.snapshot(), clean = (id: string) => s.best[id] != null, won = (id: string) => clean(id) || s.assisted[id] != null;
      const v: Record<string, number> = {}, campaign = world.campaign(), endlessLevels = world.endless(), per: Record<string, number> = {};
      const count = <T>(list: T[], is: (x: T) => boolean) => list.filter(is).length;
      const all = [...campaign, ...endlessLevels];
      for (const l of all) if (won(l.id)) for (const f of l.features) per[f] = (per[f] ?? 0) + 1;
      v['escape.campaign'] = count(campaign, (l) => won(l.id));
      v['escape.starry'] = count(campaign, (l) => clean(l.id) && world.save.starsOf(l) >= 3);
      v['escape.master'] = count(all, (l) => l.tier >= 5 && clean(l.id));
      v['escape.flawless'] = count(all, (l) => l.tier >= 2 && !!s.flawless[l.id]);
      v['escape.optimal'] = count(all, (l) => l.tier >= 2 && !!s.optimal[l.id]);
      for (const f of FEATURES) v['escape.x-' + f] = per[f] ?? 0;
      v['escape.all-extras'] = Object.keys(per).length;
      v['escape.endless'] = count(endlessLevels, (l) => won(l.id));
      v['escape.endless-master'] = count(endlessLevels, (l) => l.tier >= 5 && won(l.id));
      // a challenge's id holds its date (core/server.js), so the challenges themselves need not be loaded; an on-time mark
      // counts as solved even before its result came in
      const daily = (o: object) => Object.keys(o).filter((id) => id.startsWith('edaily-'));
      const onTime = daily(s.onTime).filter((id) => s.onTime[id]);
      v['escape.punctual'] = onTime.length;
      v['escape.regular'] = new Set([...daily(s.best), ...daily(s.assisted), ...onTime]).size;
      const holidays = new Set([...Object.keys(s.best), ...Object.keys(s.assisted)].filter((id) => id.startsWith('eholiday-'))).size;
      v['escape.first-out'] = v['escape.campaign'] + v['escape.endless'] + v['escape.regular'] + holidays;
      const own = world.mine().filter((l) => !l.copied);
      v['escape.builder'] = own.filter((l) => l.check?.status === 'ok').length;
      v['escape.on-display'] = own.filter((l) => l.publishedAt).length;
      v['escape.favourite'] = ctx.community.escapeSolvers ?? 0;
      v['escape.explorer'] = world.shared().filter((l) => won(l.id) && !world.owns(l.id)).length;
      for (const name of Object.values(C)) v[name] = ctx.counter(name);
      v['escape.rethink'] = ctx.counter(C.undo);
      return v;
    },
  };
}

/** What one move counts for: `cells`: how far the block went; `row`: how many moves in a row have let a block leave, this one included; `last`: a block with a bomb left with its last move. */
export function moveDone(m: { ev: Happened; cells: number; row: number; last: boolean }, store: Achievements = defaultStore) {
  if (m.cells > 1) store.raise(C.longWay, m.cells);
  if (m.ev.left && m.row > 1) store.raise(C.rush, m.row);
  if (m.last) store.bump(C.lastSecond);
}

export const undone = (steps: number, store: Achievements = defaultStore) => store.bump(C.undo, steps);
