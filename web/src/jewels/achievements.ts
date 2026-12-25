// Jewels' achievements: the list with its goals, how far the player is with each, and what play counts for them
// (moveDone, levelWon, undone). Most are worked out from the saved progress; the rest count as they happen.
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder. Those of the
// modes come from simulated players (2026-12: a run of Classic brings 5,000 to 140,000 points, of Rush 1,400 to 27,000,
// of Whirl 1,000 to 5,400, of Lanterns 1,000 to 70,000, of Dig 5,000 to 70,000, a move in Zen about 65).
// Ids are 'jewels.<name>' and never change once shipped.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { kindOf, PRISM } from './core/cells.js';
import type { play } from './core/engine.js';
import { FEATURES } from './core/generator.js';
import { fmt } from './i18n';
import type { JewelLevel } from './levels';
import { LEVELS } from './levels';
import { arcade, type Mode } from './state/arcade';
import { endless } from './state/endless';
import { mine } from './state/mine';
import { save as defaultSave } from './state/save';
import { sharedLevels } from './state/shared';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.features': 'Goals and obstacles', 'g.moments': 'Big moments', 'g.modes': 'Endless and modes', 'g.workshop': 'Workshop',
    'gs.features': 'Obstacles', 'gs.moments': 'Moments', 'gs.modes': 'Modes',
    'first-line.title': 'First Line', 'first-line.text': 'Win your first level.',
    'campaign.title': 'Jeweller', 'campaign.text': 'Win {n} levels of the campaign.',
    'starry.title': 'Star Collector', 'starry.text': 'Earn 3 stars on {n} levels of the campaign.',
    'master.title': 'Master Cutter', 'master.text': 'Win {n} Master levels.', 'master.text1': 'Win a Master level.',
    'flawless.title': 'Without a Scratch', 'flawless.text': 'Earn the Flawless badge on {n} levels.', 'flawless.text1': 'Earn the Flawless badge on a level.',
    'optimal.title': 'Sharp Eye', 'optimal.text': 'Earn the Gem Cutter badge on {n} levels.', 'optimal.text1': 'Earn the Gem Cutter badge on a level.',
    'spare.title': 'Plenty Left', 'spare.text': 'Reach the goal of a level with {n} moves to spare.',
    'ft.collect': 'Collector', 'ft.frost': 'Thaw', 'ft.chain': 'Unchained', 'ft.stone': 'Stonebreaker', 'ft.keys': 'Key Keeper', 'ft.fuse': 'Bomb Squad', 'ft.turn': 'Well Turned', 'ft.puzzle': 'Clean Table', 'ft.lantern': 'Night Watch', 'ft.treasure': 'Treasure Hunter',
    'ftx.collect': 'Win {n} levels where jewels are collected.', 'ftx.frost': 'Win {n} levels with frost.', 'ftx.chain': 'Win {n} levels with chains.', 'ftx.stone': 'Win {n} levels with stones.', 'ftx.keys': 'Win {n} levels with keys.', 'ftx.fuse': 'Win {n} levels with fuses.', 'ftx.turn': 'Win {n} levels where jewels are turned.', 'ftx.puzzle': 'Win {n} puzzles.', 'ftx.lantern': 'Win {n} levels with lanterns.', 'ftx.treasure': 'Win {n} levels with treasure.',
    'cascade.title': 'One Thing Leads to Another', 'cascade.text': 'Make a cascade of {n} steps.',
    'sweep.title': 'Clean Sweep', 'sweep.text': 'Clear {n} jewels with a single move.',
    'maker.title': 'Goldsmith', 'maker.text': 'Make {n} special jewels.',
    'prism.title': 'All the Colours', 'prism.text': 'Make {n} Prisms.', 'prism.text1': 'Make a Prism.',
    'rethink.title': 'Second Thoughts', 'rethink.text': 'Undo {n} moves.',
    'endless.title': 'Never Ending', 'endless.text': 'Win {n} Endless levels.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Win {n} Endless levels at Master.', 'endless-master.text1': 'Win an Endless level at Master.',
    'classic.title': 'The Old School', 'classic.text': 'Score {n} points in a run of Classic.',
    'zen.title': 'Inner Glow', 'zen.text': 'Score {n} points in Zen, all days together.',
    'rush.title': 'Quick Fingers', 'rush.text': 'Score {n} points in a run of Rush.',
    'whirl.title': 'Whirlwind', 'whirl.text': 'Score {n} points in a run of Whirl.',
    'lanterns.title': 'Lamplighter', 'lanterns.text': 'Score {n} points in a run of Lanterns.',
    'dig.title': 'Deep Digger', 'dig.text': 'Score {n} points in a run of Dig.',
    'builder.title': 'Gem Setter', 'builder.text': 'Build {n} levels in the editor that can be won.', 'builder.text1': 'Build a level in the editor that can be won.',
    'on-display.title': 'On Display', 'on-display.text': 'Share {n} of your levels.', 'on-display.text1': 'Share one of your levels.',
    'favourite.title': 'Crowd Favourite', 'favourite.text': '{n} other players win one of your shared levels.',
    'explorer.title': 'Explorer', 'explorer.text': 'Win {n} levels shared by other players.', 'explorer.text1': 'Win a level shared by another player.',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.features': 'Ziele und Hindernisse', 'g.moments': 'Große Momente', 'g.modes': 'Endlos und Modi', 'g.workshop': 'Werkstatt',
    'gs.features': 'Hindernisse', 'gs.moments': 'Momente', 'gs.modes': 'Modi',
    'first-line.title': 'Die erste Reihe', 'first-line.text': 'Gewinne dein erstes Level.',
    'campaign.title': 'Juwelier', 'campaign.text': 'Gewinne {n} Level der Kampagne.',
    'starry.title': 'Sternensammler', 'starry.text': 'Hole 3 Sterne in {n} Leveln der Kampagne.',
    'master.title': 'Meisterschliff', 'master.text': 'Gewinne {n} Meister-Level.', 'master.text1': 'Gewinne ein Meister-Level.',
    'flawless.title': 'Ohne Kratzer', 'flawless.text': 'Hole das Abzeichen Makellos in {n} Leveln.', 'flawless.text1': 'Hole das Abzeichen Makellos in einem Level.',
    'optimal.title': 'Scharfes Auge', 'optimal.text': 'Hole das Abzeichen Feinschliff in {n} Leveln.', 'optimal.text1': 'Hole das Abzeichen Feinschliff in einem Level.',
    'spare.title': 'Reichlich übrig', 'spare.text': 'Erreiche das Ziel eines Levels, wenn noch {n} Züge übrig sind.',
    'ft.collect': 'Sammler', 'ft.frost': 'Tauwetter', 'ft.chain': 'Entfesselt', 'ft.stone': 'Steinbrecher', 'ft.keys': 'Schlüsselmeister', 'ft.fuse': 'Entschärft', 'ft.turn': 'Gut gedreht', 'ft.puzzle': 'Reiner Tisch', 'ft.lantern': 'Nachtwache', 'ft.treasure': 'Schatzsucher',
    'ftx.collect': 'Gewinne {n} Level, in denen Juwelen gesammelt werden.', 'ftx.frost': 'Gewinne {n} Level mit Frost.', 'ftx.chain': 'Gewinne {n} Level mit Ketten.', 'ftx.stone': 'Gewinne {n} Level mit Steinen.', 'ftx.keys': 'Gewinne {n} Level mit Schlüsseln.', 'ftx.fuse': 'Gewinne {n} Level mit Lunten.', 'ftx.turn': 'Gewinne {n} Level, in denen gedreht wird.', 'ftx.puzzle': 'Gewinne {n} Rätsel.', 'ftx.lantern': 'Gewinne {n} Level mit Laternen.', 'ftx.treasure': 'Gewinne {n} Level mit Schätzen.',
    'cascade.title': 'Eins führt zum anderen', 'cascade.text': 'Löse eine Kettenreaktion mit {n} Schritten aus.',
    'sweep.title': 'Großreinemachen', 'sweep.text': 'Räume mit einem Zug {n} Juwelen ab.',
    'maker.title': 'Goldschmied', 'maker.text': 'Erschaffe {n} besondere Juwelen.',
    'prism.title': 'Alle Farben', 'prism.text': 'Erschaffe {n} Prismen.', 'prism.text1': 'Erschaffe ein Prisma.',
    'rethink.title': 'Kommando zurück', 'rethink.text': 'Mache {n} Züge rückgängig.',
    'endless.title': 'Ohne Ende', 'endless.text': 'Gewinne {n} Endlos-Level.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Gewinne {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Gewinne ein Endlos-Level der Stufe Meister.',
    'classic.title': 'Alte Schule', 'classic.text': 'Hole {n} Punkte in einem Klassik-Lauf.',
    'zen.title': 'Inneres Leuchten', 'zen.text': 'Hole {n} Punkte im Zen-Modus, alle Tage zusammen.',
    'rush.title': 'Flinke Finger', 'rush.text': 'Hole {n} Punkte in einem Rush-Lauf.',
    'whirl.title': 'Wirbelwind', 'whirl.text': 'Hole {n} Punkte in einem Wirbel-Lauf.',
    'lanterns.title': 'Laternenfänger', 'lanterns.text': 'Hole {n} Punkte in einem Laternen-Lauf.',
    'dig.title': 'Tiefbau', 'dig.text': 'Hole {n} Punkte in einem Graben-Lauf.',
    'builder.title': 'Edelsteinfasser', 'builder.text': 'Baue im Editor {n} Level, die sich gewinnen lassen.', 'builder.text1': 'Baue im Editor ein Level, das sich gewinnen lässt.',
    'on-display.title': 'Ausgestellt', 'on-display.text': 'Teile {n} deiner Level.', 'on-display.text1': 'Teile eines deiner Level.',
    'favourite.title': 'Publikumsliebling', 'favourite.text': '{n} andere Spieler gewinnen eines deiner geteilten Level.',
    'explorer.title': 'Entdecker', 'explorer.text': 'Gewinne {n} Level, die andere Spieler geteilt haben.', 'explorer.text1': 'Gewinne ein Level, das ein anderer Spieler geteilt hat.',
  },
});

const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
const tiers = (...goals: number[]) => goals.map((goal, i) => ({ medal: MEDALS[i], goal }));

type Spec = { name: string; group: string; icon: string; tiers: Def['tiers']; hidden?: boolean };
function def(s: Spec): Def {
  return {
    id: 'jewels.' + s.name, game: 'jewels', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    // a separate text for a goal of one reads better ("a Master level") where there is one
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}
const ICONS: Record<string, string> = { collect: 'gem', frost: 'snowflake', chain: 'link', stone: 'mountain', keys: 'key-round', fuse: 'flame', turn: 'rotate-cw', puzzle: 'brain', lantern: 'lantern', treasure: 'chest' };

export const DEFS: Def[] = [
  def({ name: 'first-line', group: 'progress', icon: 'gem', tiers: tiers(1) }),
  def({ name: 'campaign', group: 'progress', icon: 'trophy', tiers: tiers(30, 120, 220) }),
  def({ name: 'starry', group: 'progress', icon: 'star', tiers: tiers(30, 120, 220) }),
  def({ name: 'master', group: 'progress', icon: 'medal', tiers: tiers(1, 15, 75) }),

  def({ name: 'flawless', group: 'skill', icon: 'badge-check', tiers: tiers(1, 50, 200) }),
  def({ name: 'optimal', group: 'skill', icon: 'badge-star', tiers: tiers(1, 25, 100) }),
  def({ name: 'spare', group: 'skill', icon: 'heart', tiers: tiers(5, 10, 15) }),

  ...FEATURES.map((f: string): Def => ({
    id: 'jewels.ft-' + f, game: 'jewels', group: 'features', icon: ICONS[f]!, tiers: tiers(5, 25, 75),
    title: () => t('ft.' + f), text: (n) => t('ftx.' + f, { n: fmt(n) }),
  })),

  def({ name: 'cascade', group: 'moments', icon: 'chevron-down', tiers: tiers(4, 6, 8) }),
  def({ name: 'sweep', group: 'moments', icon: 'sparkles', tiers: tiers(20, 35, 50) }),
  def({ name: 'maker', group: 'moments', icon: 'hammer', tiers: tiers(50, 500, 2500) }),
  def({ name: 'prism', group: 'moments', icon: 'palette', tiers: tiers(1, 25, 150) }),
  def({ name: 'rethink', group: 'moments', icon: 'undo-2', tiers: tiers(10, 50, 200), hidden: true }),

  def({ name: 'endless', group: 'modes', icon: 'infinity', tiers: tiers(10, 100, 500) }),
  def({ name: 'endless-master', group: 'modes', icon: 'crown', tiers: tiers(1, 10, 50) }),
  def({ name: 'classic', group: 'modes', icon: 'gem', tiers: tiers(10_000, 50_000, 200_000) }),
  def({ name: 'zen', group: 'modes', icon: 'orbit', tiers: tiers(50_000, 500_000, 5_000_000) }),
  def({ name: 'rush', group: 'modes', icon: 'zap', tiers: tiers(3000, 12_000, 30_000) }),
  def({ name: 'whirl', group: 'modes', icon: 'rotate-cw', tiers: tiers(2000, 6000, 15_000) }),
  def({ name: 'lanterns', group: 'modes', icon: 'lantern', tiers: tiers(3000, 15_000, 50_000) }),
  def({ name: 'dig', group: 'modes', icon: 'pickaxe', tiers: tiers(10_000, 30_000, 60_000) }),

  // the Workshop: the only achievements a level a player built counts for
  def({ name: 'builder', group: 'workshop', icon: 'hammer', tiers: tiers(1, 5, 20) }),
  def({ name: 'on-display', group: 'workshop', icon: 'share-2', tiers: tiers(1, 3, 10) }),
  def({ name: 'favourite', group: 'workshop', icon: 'users-round', tiers: tiers(3, 10, 25) }),
  def({ name: 'explorer', group: 'workshop', icon: 'compass', tiers: tiers(1, 10, 50) }),
];

export const GROUPS = ['progress', 'skill', 'features', 'moments', 'modes', 'workshop'].map((id) => ({ id, title: () => t('g.' + id), short: () => { const s = t('gs.' + id); return s === 'gs.' + id ? t('g.' + id) : s; } }));

/** The counters play raises (kept per device, added up or the largest over the devices). */
export const C = { spare: 'jewels.spare', cascade: 'jewels.cascade', sweep: 'jewels.sweep', maker: 'jewels.maker', prism: 'jewels.prism', undo: 'jewels.undo' } as const;
const MAX = new Set<string>([C.spare, C.cascade, C.sweep]);
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: MAX.has(name) ? 'max' : 'sum' }));

/** Where the values come from; replaceable in tests. */
export type World = {
  save: { snapshot: () => { best: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean> }; starsOf: (lv: JewelLevel) => number };
  campaign: () => JewelLevel[];
  endless: () => JewelLevel[];
  /** What a mode counts: Zen its total, the others their best run. */
  mode: (mode: Mode) => number;
  /** The player's own levels (the editor's), whether an id is one of them (deleted ones too), the shared levels. */
  mine: () => { id: string; check?: { status: string }; copied?: boolean; publishedAt?: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string }[];
};
const defaultWorld = (): World => ({
  save: defaultSave, campaign: () => LEVELS, endless: () => endless.list(), mode: (m) => (m === 'zen' ? arcade.total(m) : arcade.best(m)),
  mine: () => mine.list(), owns: (id) => mine.owns(id), shared: () => sharedLevels(),
});

export function jewelsSource(world: World = defaultWorld()): Source {
  return {
    game: 'jewels',
    defs: DEFS,
    counters: COUNTERS,
    groups: GROUPS,
    ready: () => Promise.resolve(),
    values(ctx: Context) {
      const s = world.save.snapshot(), won = (l: { id: string }) => s.best[l.id] != null;
      const campaign = world.campaign().filter(won), endlessLevels = world.endless().filter(won), all = [...campaign, ...endlessLevels];
      const own = world.mine().filter((l) => !l.copied);
      const v: Record<string, number> = {
        'first-line': all.length,
        campaign: campaign.length,
        starry: campaign.filter((l) => world.save.starsOf(l) >= 3).length,
        master: all.filter((l) => l.tier >= 5).length,
        flawless: all.filter((l) => s.flawless[l.id]).length,
        optimal: all.filter((l) => s.optimal[l.id]).length,
        endless: endlessLevels.length,
        'endless-master': endlessLevels.filter((l) => l.tier >= 5).length,
        rethink: ctx.counter(C.undo),
        builder: own.filter((l) => l.check?.status === 'ok').length,
        'on-display': own.filter((l) => l.publishedAt).length,
        favourite: ctx.community.jewelsSolvers ?? 0,
        explorer: world.shared().filter((l) => won(l) && !world.owns(l.id)).length,
      };
      for (const f of FEATURES as string[]) v['ft-' + f] = all.filter((l) => l.features.includes(f)).length;
      for (const m of ['classic', 'zen', 'rush', 'whirl', 'lanterns', 'dig'] as const) v[m] = world.mode(m);
      for (const name of Object.values(C)) v[name.slice('jewels.'.length)] = ctx.counter(name);
      return Object.fromEntries(Object.entries(v).map(([name, n]) => ['jewels.' + name, n]));
    },
  };
}

/** What a move of the game's own levels and modes counts for (never one of a Workshop level). `moves`: so many the player made while it went on (the modes); what a single one clears is not told then. */
export function moveDone({ steps }: Pick<NonNullable<ReturnType<typeof play>>, 'steps'>, moves = 1, store: Achievements = defaultStore) {
  const cleared = steps.reduce((n, s) => n + s.cleared.length, 0), made = steps.flatMap((s) => s.made as { cell: number }[]), prisms = made.filter((m) => kindOf(m.cell) === PRISM).length;
  const chain = Math.max(0, ...steps.filter((s) => s.cleared.length).map((s) => s.chain));
  if (chain) store.raise(C.cascade, chain);
  if (cleared && moves === 1) store.raise(C.sweep, cleared);
  if (made.length) store.bump(C.maker, made.length);
  if (prisms) store.bump(C.prism, prisms);
}
/** The goal of one of the game's own levels is reached, with so many moves left. */
export const levelWon = (left: number, store: Achievements = defaultStore) => store.raise(C.spare, left);
export const undone = (store: Achievements = defaultStore) => store.bump(C.undo);
