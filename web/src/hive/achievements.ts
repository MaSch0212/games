// Hive's achievements: the list with its goals, how far the player is with each, and what play counts for them
// (cellOpened, levelWon). Most are worked out from the saved progress, so players earn what they already did; the rest
// count from now on (cells opened, honey found, wins in a row without a mistake, wins without looking at a clue's cells).
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder.
// Ids are 'hive.<name>' and never change once shipped.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { MAX_H, MAX_W } from './core/grid.js';
import { sizeFor } from './core/sizes.js';
import type { HiveLevel } from './levels';
import { LEVELS } from './levels';
import { endless } from './state/endless';
import { save as defaultSave } from './state/save';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.hive': 'In the hive', 'g.modes': 'Endless', 'g.workshop': 'Workshop',
    'first-comb.title': 'First Comb', 'first-comb.text': 'Win your first level.',
    'campaign.title': 'Busy Bee', 'campaign.text': 'Win {n} levels of the campaign.',
    'starry.title': 'Star Collector', 'starry.text': 'Earn 3 stars on {n} levels of the campaign.',
    'master.title': 'Queen Bee', 'master.text': 'Win {n} Master levels.', 'master.text1': 'Win a Master level.',
    'flawless.title': 'Steady Hand', 'flawless.text': 'Earn the Flawless badge on {n} levels.', 'flawless.text1': 'Earn the Flawless badge on a level.',
    'swift.title': 'Quick Bee', 'swift.text': 'Earn the Swift badge on {n} levels.', 'swift.text1': 'Earn the Swift badge on a level.',
    'run.title': 'Clean Streak', 'run.text': 'Win {n} levels in a row without a mistake.',
    'no-peek.title': 'In Your Head', 'no-peek.text': 'Win {n} levels without lighting up a clue’s cells.', 'no-peek.text1': 'Win a level without lighting up a clue’s cells.',
    'full-size.title': 'The Whole Hive', 'full-size.text': 'Win {n} levels on the biggest comb.', 'full-size.text1': 'Win a level on the biggest comb.',
    'cells.title': 'Uncapper', 'cells.text': 'Open {n} cells.',
    'honey.title': 'Honey Harvest', 'honey.text': 'Find {n} honey cells.',
    'endless.title': 'Never Ending', 'endless.text': 'Win {n} Endless levels.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Win {n} Endless levels at Master.', 'endless-master.text1': 'Win an Endless level at Master.',
    'builder.title': 'Comb Builder', 'builder.text': 'Build {n} levels in the editor that can be solved.', 'builder.text1': 'Build a level in the editor that can be solved.',
    'on-display.title': 'On Display', 'on-display.text': 'Share {n} of your levels.', 'on-display.text1': 'Share one of your levels.',
    'favourite.title': 'Crowd Favourite', 'favourite.text': '{n} other players win one of your shared levels.',
    'explorer.title': 'Explorer', 'explorer.text': 'Win {n} levels shared by other players.', 'explorer.text1': 'Win a level shared by another player.',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.hive': 'Im Bienenstock', 'g.modes': 'Endlos', 'g.workshop': 'Werkstatt',
    'first-comb.title': 'Die erste Wabe', 'first-comb.text': 'Gewinne dein erstes Level.',
    'campaign.title': 'Fleißige Biene', 'campaign.text': 'Gewinne {n} Level der Kampagne.',
    'starry.title': 'Sternensammler', 'starry.text': 'Hole 3 Sterne in {n} Leveln der Kampagne.',
    'master.title': 'Bienenkönigin', 'master.text': 'Gewinne {n} Meister-Level.', 'master.text1': 'Gewinne ein Meister-Level.',
    'flawless.title': 'Ruhige Hand', 'flawless.text': 'Hole das Abzeichen Fehlerfrei in {n} Leveln.', 'flawless.text1': 'Hole das Abzeichen Fehlerfrei in einem Level.',
    'swift.title': 'Flotte Biene', 'swift.text': 'Hole das Abzeichen Flink in {n} Leveln.', 'swift.text1': 'Hole das Abzeichen Flink in einem Level.',
    'run.title': 'Saubere Serie', 'run.text': 'Gewinne {n} Level hintereinander ohne Fehler.',
    'no-peek.title': 'Alles im Kopf', 'no-peek.text': 'Gewinne {n} Level, ohne die Zellen eines Hinweises hervorzuheben.', 'no-peek.text1': 'Gewinne ein Level, ohne die Zellen eines Hinweises hervorzuheben.',
    'full-size.title': 'Der ganze Stock', 'full-size.text': 'Gewinne {n} Level auf der größten Wabe.', 'full-size.text1': 'Gewinne ein Level auf der größten Wabe.',
    'cells.title': 'Entdeckler', 'cells.text': 'Öffne {n} Zellen.',
    'honey.title': 'Honigernte', 'honey.text': 'Finde {n} Honigzellen.',
    'endless.title': 'Ohne Ende', 'endless.text': 'Gewinne {n} Endlos-Level.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Gewinne {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Gewinne ein Endlos-Level der Stufe Meister.',
    'builder.title': 'Wabenbauer', 'builder.text': 'Baue im Editor {n} Level, die sich lösen lassen.', 'builder.text1': 'Baue im Editor ein Level, das sich lösen lässt.',
    'on-display.title': 'Ausgestellt', 'on-display.text': 'Teile {n} deiner Level.', 'on-display.text1': 'Teile eines deiner Level.',
    'favourite.title': 'Publikumsliebling', 'favourite.text': '{n} andere Spieler gewinnen eines deiner geteilten Level.',
    'explorer.title': 'Entdecker', 'explorer.text': 'Gewinne {n} Level, die andere Spieler geteilt haben.', 'explorer.text1': 'Gewinne ein Level, das ein anderer Spieler geteilt hat.',
  },
});

const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);
const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
const tiers = (...goals: number[]) => goals.map((goal, i) => ({ medal: MEDALS[i], goal }));

type Spec = { name: string; group: string; icon: string; tiers: Def['tiers']; hidden?: boolean };
function def(s: Spec): Def {
  return {
    id: 'hive.' + s.name, game: 'hive', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}

export const DEFS: Def[] = [
  def({ name: 'first-comb', group: 'progress', icon: 'hexagon', tiers: tiers(1) }),
  def({ name: 'campaign', group: 'progress', icon: 'trophy', tiers: tiers(50, 300, 700) }),
  def({ name: 'starry', group: 'progress', icon: 'star', tiers: tiers(50, 300, 700) }),
  def({ name: 'master', group: 'progress', icon: 'medal', tiers: tiers(1, 50, 200) }),

  def({ name: 'flawless', group: 'skill', icon: 'badge-check', tiers: tiers(1, 100, 500) }),
  def({ name: 'swift', group: 'skill', icon: 'badge-star', tiers: tiers(1, 50, 300) }),
  def({ name: 'run', group: 'skill', icon: 'flame', tiers: tiers(5, 20, 50) }),
  def({ name: 'no-peek', group: 'skill', icon: 'brain', tiers: tiers(1, 25, 150) }),

  def({ name: 'full-size', group: 'hive', icon: 'map', tiers: tiers(1, 10, 50) }),
  def({ name: 'cells', group: 'hive', icon: 'layout-grid', tiers: tiers(1000, 25000, 150000) }),
  def({ name: 'honey', group: 'hive', icon: 'hexagon', tiers: tiers(500, 10000, 60000) }),

  def({ name: 'endless', group: 'modes', icon: 'infinity', tiers: tiers(10, 100, 500) }),
  def({ name: 'endless-master', group: 'modes', icon: 'crown', tiers: tiers(1, 10, 50) }),

  // the Workshop: the only achievements a level a player built counts for
  def({ name: 'builder', group: 'workshop', icon: 'hammer', tiers: tiers(1, 5, 20) }),
  def({ name: 'on-display', group: 'workshop', icon: 'share-2', tiers: tiers(1, 3, 10) }),
  def({ name: 'favourite', group: 'workshop', icon: 'users-round', tiers: tiers(3, 10, 25) }),
  def({ name: 'explorer', group: 'workshop', icon: 'compass', tiers: tiers(1, 10, 50) }),
];

export const GROUPS = ['progress', 'skill', 'hive', 'modes', 'workshop'].map((id) => ({ id, title: () => t('g.' + id) }));

/** The counters play raises (kept per device, added up or the largest over the devices). */
export const C = { cells: 'hive.cells', honey: 'hive.honey', run: 'hive.run', noPeek: 'hive.no-peek' } as const;
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: name === C.run ? 'max' : 'sum' }));

/** Where the values come from; replaceable in tests (and the Workshop's, set once it is there: setWorkshop). */
export type World = {
  save: { snapshot: () => { best: Record<string, number>; flawless: Record<string, boolean>; swift: Record<string, boolean> }; starsOf: (lv: HiveLevel) => number };
  campaign: () => HiveLevel[];
  endless: () => HiveLevel[];
  mine: () => { id: string; check?: { status: string }; copied?: boolean; publishedAt?: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string }[];
};
let workshop: Pick<World, 'mine' | 'owns' | 'shared'> = { mine: () => [], owns: () => false, shared: () => [] };
/** The Workshop's lists (state/mine.ts, state/shared.ts), for the defaults. */
export const setWorkshop = (w: typeof workshop) => { workshop = w; };
const defaultWorld = (): World => ({
  save: defaultSave, campaign: () => LEVELS, endless: () => endless.list(),
  mine: () => workshop.mine(), owns: (id) => workshop.owns(id), shared: () => workshop.shared(),
});

/** A level on the largest board of its tiling (the one standing in for hexagons' 33 × 17, sizes.js). */
export const isFullSize = (l: HiveLevel) => { const m = sizeFor(l.tiling ?? 'hex', MAX_W, MAX_H); return l.w >= m.w && l.h >= m.h; };

export function hiveSource(world: World = defaultWorld()): Source {
  return {
    game: 'hive',
    defs: DEFS,
    counters: COUNTERS,
    groups: GROUPS,
    ready: () => Promise.resolve(),
    values(ctx: Context) {
      const s = world.save.snapshot();
      const won = (l: HiveLevel) => s.best[l.id] != null || (s as { assisted?: Record<string, number> }).assisted?.[l.id] != null;
      const v: Record<string, number> = {};
      const campaign = world.campaign(), endlessLevels = world.endless();
      let campaignWon = 0, starry = 0, master = 0, flawless = 0, swift = 0, full = 0, endlessWon = 0, endlessMaster = 0;
      for (const l of [...campaign, ...endlessLevels]) {
        if (!won(l)) continue;
        if (l.tier >= 5) master++;
        if (s.flawless[l.id]) flawless++;
        if (s.swift[l.id]) swift++;
        if (isFullSize(l)) full++;
      }
      for (const l of campaign) if (won(l)) { campaignWon++; if (world.save.starsOf(l) >= 3) starry++; }
      for (const l of endlessLevels) if (won(l)) { endlessWon++; if (l.tier >= 5) endlessMaster++; }
      v['hive.first-comb'] = campaignWon + endlessWon;
      v['hive.campaign'] = campaignWon;
      v['hive.starry'] = starry;
      v['hive.master'] = master;
      v['hive.flawless'] = flawless;
      v['hive.swift'] = swift;
      v['hive.full-size'] = full;
      v['hive.endless'] = endlessWon;
      v['hive.endless-master'] = endlessMaster;
      for (const name of Object.values(C)) v[name] = ctx.counter(name);
      const own = world.mine().filter((l) => !l.copied);
      v['hive.builder'] = own.filter((l) => l.check?.status === 'ok').length;
      v['hive.on-display'] = own.filter((l) => l.publishedAt).length;
      v['hive.favourite'] = ctx.community.hiveSolvers ?? 0;
      v['hive.explorer'] = world.shared().filter((l) => s.best[l.id] != null && !world.owns(l.id)).length;
      return v;
    },
  };
}

const RUN_KEY = 'games.hive.run';
const readRun = () => { try { return Number(localStorage.getItem(RUN_KEY)) | 0; } catch { return 0; } };

/** A cell opened right: honey or empty. */
export function cellOpened(honey: boolean, store: Achievements = defaultStore) {
  store.bump(C.cells);
  if (honey) store.bump(C.honey);
}

/** A win of the game's own levels (never a Workshop one): the run without mistakes, and whether no clue was lit. */
export function levelWon(mistakes: number, peeked: boolean, store: Achievements = defaultStore) {
  const run = mistakes === 0 ? readRun() + 1 : 0;
  try { localStorage.setItem(RUN_KEY, String(run)); } catch { /* storage unavailable */ }
  store.raise(C.run, run);
  if (!peeked) store.bump(C.noPeek);
}
