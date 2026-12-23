// Bubbles' achievements: the list with its goals, how far the player is with each, and what a shot or a win counts for
// them (shotDone, levelWon). Most are worked out from the saved progress (levels, badges, Zen and Rush), so players
// earn what they already did; the rest count from now on (big drops, chains, wins without a swap, ...).
//
// The goals are fixed numbers, never "every level": a level added later never makes an achievement harder. They are
// set for the campaign as planned (about 2,000 levels), not for the few dozen it has now.
// Ids are 'bubbles.<name>' and never change once shipped.
import { achievements as defaultStore, type Achievements, type Context, type Counter, type Def, type Medal, type Source } from '../achievements/store';
import { createI18n } from '../shared/i18n';
import { featuresOf } from './core/engine.js';
import type { BubbleLevel } from './levels';
import { LEVELS } from './levels';
import { arcade } from './state/arcade';
import { endless } from './state/endless';
import { mine } from './state/mine';
import { save as defaultSave } from './state/save';
import { sharedLevels } from './state/shared';

const { t } = createI18n({
  en: {
    'g.progress': 'Campaign', 'g.skill': 'Skill', 'g.specials': 'Special bubbles', 'g.tricks': 'Big moments', 'g.modes': 'Endless, Zen and Rush', 'g.workshop': 'Workshop',
    'gs.specials': 'Specials', 'gs.tricks': 'Moments', 'gs.modes': 'Endless',
    'builder.title': 'Bubble Builder', 'builder.text': 'Build {n} levels in the editor that can be cleared.', 'builder.text1': 'Build a level in the editor that can be cleared.',
    'on-display.title': 'On Display', 'on-display.text': 'Share {n} of your levels.', 'on-display.text1': 'Share one of your levels.',
    'favourite.title': 'Crowd Favourite', 'favourite.text': '{n} other players win one of your shared levels.',
    'explorer.title': 'Explorer', 'explorer.text': 'Win {n} levels shared by other players.', 'explorer.text1': 'Win a level shared by another player.',
    'first-pop.title': 'First Pop', 'first-pop.text': 'Win your first level.',
    'campaign.title': 'Bubble Hunter', 'campaign.text': 'Win {n} levels of the campaign.',
    'starry.title': 'Star Collector', 'starry.text': 'Earn 3 stars on {n} levels of the campaign.',
    'flawless.title': 'Clean Shot', 'flawless.text': 'Earn the Flawless badge on {n} levels.', 'flawless.text1': 'Earn the Flawless badge on a level.',
    'optimal.title': 'Sharpshooter', 'optimal.text': 'Earn the Optimal badge on {n} levels.', 'optimal.text1': 'Earn the Optimal badge on a level.',
    'master.title': 'Bubble Master', 'master.text': 'Win {n} Master levels.', 'master.text1': 'Win a Master level.',
    'spare.title': 'Plenty Left', 'spare.text': 'Win a level with {n} shots to spare.',
    'no-swap.title': 'Take It As It Comes', 'no-swap.text': 'Win {n} levels without swapping a bubble.',
    'avalanche.title': 'Avalanche', 'avalanche.text': 'Drop {n} bubbles with a single shot.',
    'chain.title': 'Chain Reaction', 'chain.text': 'Set off {n} blast bubbles with a single shot.',
    'big-group.title': 'Big Pop', 'big-group.text': 'Pop {n} bubbles with a single shot.',
    'rows.title': 'Line Cutter', 'rows.text': 'Clear {n} lines with row breakers.',
    'boom.title': 'Boom', 'boom.text': 'Set off {n} big bombs.',
    'rethink.title': 'Second Thoughts', 'rethink.text': 'Undo {n} shots.',
    'endless.title': 'Never Ending', 'endless.text': 'Win {n} Endless levels.',
    'endless-master.title': 'Endless Master', 'endless-master.text': 'Win {n} Endless levels at Master.', 'endless-master.text1': 'Win an Endless level at Master.',
    'zen.title': 'Inner Peace', 'zen.text': 'Score {n} points in Zen, all days together.',
    'rush.title': 'Rush Hour', 'rush.text': 'Last {n} seconds in a Rush run.',
    'sp.text': 'Win {n} levels with {sp}.',
    'sp.stone': 'Rolling Stones', 'sp.blast': 'Blast Off', 'sp.breaker': 'Row Breaker', 'sp.wild': 'Wild Card', 'sp.bomb': 'Demolition', 'sp.pegs': 'Pinball',
    'spn.stone': 'stones', 'spn.blast': 'blast bubbles', 'spn.breaker': 'row breakers', 'spn.wild': 'wild bubbles', 'spn.bomb': 'big bombs', 'spn.pegs': 'pegs',
  },
  de: {
    'g.progress': 'Kampagne', 'g.skill': 'Können', 'g.specials': 'Besondere Blasen', 'g.tricks': 'Große Momente', 'g.modes': 'Endlos, Zen und Rush', 'g.workshop': 'Werkstatt',
    'gs.specials': 'Besondere', 'gs.tricks': 'Momente', 'gs.modes': 'Endlos',
    'builder.title': 'Blasenbauer', 'builder.text': 'Baue im Editor {n} Level, die sich räumen lassen.', 'builder.text1': 'Baue im Editor ein Level, das sich räumen lässt.',
    'on-display.title': 'Ausgestellt', 'on-display.text': 'Teile {n} deiner Level.', 'on-display.text1': 'Teile eines deiner Level.',
    'favourite.title': 'Publikumsliebling', 'favourite.text': '{n} andere Spieler gewinnen eines deiner geteilten Level.',
    'explorer.title': 'Entdecker', 'explorer.text': 'Gewinne {n} Level, die andere Spieler geteilt haben.', 'explorer.text1': 'Gewinne ein Level, das ein anderer Spieler geteilt hat.',
    'first-pop.title': 'Der erste Plopp', 'first-pop.text': 'Gewinne dein erstes Level.',
    'campaign.title': 'Blasenjäger', 'campaign.text': 'Gewinne {n} Level der Kampagne.',
    'starry.title': 'Sternensammler', 'starry.text': 'Hole 3 Sterne in {n} Leveln der Kampagne.',
    'flawless.title': 'Sauberer Schuss', 'flawless.text': 'Hole das Abzeichen Makellos in {n} Leveln.', 'flawless.text1': 'Hole das Abzeichen Makellos in einem Level.',
    'optimal.title': 'Scharfschütze', 'optimal.text': 'Hole das Abzeichen Optimal in {n} Leveln.', 'optimal.text1': 'Hole das Abzeichen Optimal in einem Level.',
    'master.title': 'Blasenmeister', 'master.text': 'Gewinne {n} Meister-Level.', 'master.text1': 'Gewinne ein Meister-Level.',
    'spare.title': 'Reichlich übrig', 'spare.text': 'Gewinne ein Level mit {n} Schüssen übrig.',
    'no-swap.title': 'Wie es kommt', 'no-swap.text': 'Gewinne {n} Level, ohne eine Blase zu tauschen.',
    'avalanche.title': 'Lawine', 'avalanche.text': 'Lass mit einem Schuss {n} Blasen fallen.',
    'chain.title': 'Kettenreaktion', 'chain.text': 'Zünde mit einem Schuss {n} Explosionsblasen.',
    'big-group.title': 'Großes Platzen', 'big-group.text': 'Lass mit einem Schuss {n} Blasen platzen.',
    'rows.title': 'Linienschneider', 'rows.text': 'Räume {n} Reihen mit Reihenbrechern.',
    'boom.title': 'Bumm', 'boom.text': 'Zünde {n} große Bomben.',
    'rethink.title': 'Kommando zurück', 'rethink.text': 'Mache {n} Schüsse rückgängig.',
    'endless.title': 'Ohne Ende', 'endless.text': 'Gewinne {n} Endlos-Level.',
    'endless-master.title': 'Endlos-Meister', 'endless-master.text': 'Gewinne {n} Endlos-Level der Stufe Meister.', 'endless-master.text1': 'Gewinne ein Endlos-Level der Stufe Meister.',
    'zen.title': 'Innere Ruhe', 'zen.text': 'Hole {n} Punkte im Zen-Modus, alle Tage zusammen.',
    'rush.title': 'Stoßzeit', 'rush.text': 'Halte in einem Rush-Lauf {n} Sekunden durch.',
    'sp.text': 'Gewinne {n} Level mit {sp}.',
    'sp.stone': 'Steinschlag', 'sp.blast': 'Volle Ladung', 'sp.breaker': 'Reihenbrecher', 'sp.wild': 'Joker', 'sp.bomb': 'Abrissbirne', 'sp.pegs': 'Flipper',
    'spn.stone': 'Steinen', 'spn.blast': 'Explosionsblasen', 'spn.breaker': 'Reihenbrechern', 'spn.wild': 'Joker-Blasen', 'spn.bomb': 'großen Bomben', 'spn.pegs': 'Stiften',
  },
});

const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);
const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];
const tiers = (...goals: number[]) => goals.map((goal, i) => ({ medal: MEDALS[i], goal }));

type Spec = { name: string; group: string; icon: string; tiers: Def['tiers']; hidden?: boolean };
function def(s: Spec): Def {
  return {
    id: 'bubbles.' + s.name, game: 'bubbles', group: s.group, icon: s.icon, tiers: s.tiers, hidden: s.hidden,
    title: () => t(s.name + '.title'),
    // a separate text for a goal of one reads better ("a Master level") where there is one
    text: (n) => (n === 1 && t(s.name + '.text1') !== s.name + '.text1' ? t(s.name + '.text1') : t(s.name + '.text', { n: fmt(n) })),
  };
}

/** The special bubbles, each with an achievement of its own (in the order the campaign brings them). */
export const SPECIALS: { feat: string; icon: string }[] = [
  { feat: 'stone', icon: 'mountain' }, { feat: 'blast', icon: 'zap' }, { feat: 'breaker', icon: 'move-right' },
  { feat: 'wild', icon: 'sparkles' }, { feat: 'bomb', icon: 'flame' }, { feat: 'pegs', icon: 'circle-dashed' },
];

export const DEFS: Def[] = [
  def({ name: 'first-pop', group: 'progress', icon: 'bubbles', tiers: tiers(1) }),
  def({ name: 'campaign', group: 'progress', icon: 'trophy', tiers: tiers(100, 750, 2000) }),
  def({ name: 'starry', group: 'progress', icon: 'star', tiers: tiers(100, 750, 2000) }),
  def({ name: 'master', group: 'progress', icon: 'medal', tiers: tiers(1, 50, 300) }),

  def({ name: 'flawless', group: 'skill', icon: 'badge-check', tiers: tiers(1, 100, 1000) }),
  def({ name: 'optimal', group: 'skill', icon: 'badge-star', tiers: tiers(1, 50, 500) }),
  def({ name: 'spare', group: 'skill', icon: 'heart', tiers: tiers(3, 6, 10) }),
  def({ name: 'no-swap', group: 'skill', icon: 'lock', tiers: tiers(10, 100, 500) }),

  ...SPECIALS.map(({ feat, icon }): Def => ({
    id: 'bubbles.sp-' + feat, game: 'bubbles', group: 'specials', icon, tiers: tiers(10, 75, 250),
    title: () => t('sp.' + feat), text: (n) => t('sp.text', { n: fmt(n), sp: t('spn.' + feat) }),
  })),

  def({ name: 'avalanche', group: 'tricks', icon: 'chevron-down', tiers: tiers(10, 20, 35) }),
  def({ name: 'chain', group: 'tricks', icon: 'zap', tiers: tiers(2, 3, 5) }),
  def({ name: 'big-group', group: 'tricks', icon: 'party-popper', tiers: tiers(10, 18, 30) }),
  def({ name: 'rows', group: 'tricks', icon: 'move-right', tiers: tiers(25, 250, 1000) }),
  def({ name: 'boom', group: 'tricks', icon: 'flame', tiers: tiers(10, 100, 500) }),
  def({ name: 'rethink', group: 'tricks', icon: 'undo-2', tiers: tiers(10, 50, 200), hidden: true }),

  def({ name: 'endless', group: 'modes', icon: 'infinity', tiers: tiers(10, 100, 500) }),
  def({ name: 'endless-master', group: 'modes', icon: 'crown', tiers: tiers(1, 10, 50) }),
  def({ name: 'zen', group: 'modes', icon: 'sun-moon', tiers: tiers(250000, 2500000, 25000000) }),
  def({ name: 'rush', group: 'modes', icon: 'clock', tiers: tiers(60, 360, 600) }),

  // the Workshop: the only achievements a level a player built counts for
  def({ name: 'builder', group: 'workshop', icon: 'hammer', tiers: tiers(1, 5, 20) }),
  def({ name: 'on-display', group: 'workshop', icon: 'share-2', tiers: tiers(1, 3, 10) }),
  def({ name: 'favourite', group: 'workshop', icon: 'users-round', tiers: tiers(3, 10, 25) }),
  def({ name: 'explorer', group: 'workshop', icon: 'compass', tiers: tiers(1, 10, 50) }),
];

export const GROUPS = ['progress', 'skill', 'specials', 'tricks', 'modes', 'workshop'].map((id) => ({ id, title: () => t('g.' + id), short: () => { const s = t('gs.' + id); return s === 'gs.' + id ? t('g.' + id) : s; } }));

/** The counters play raises (kept per device, added up or the largest over the devices). */
export const C = {
  spare: 'bubbles.spare',
  noSwap: 'bubbles.no-swap',
  avalanche: 'bubbles.avalanche',
  chain: 'bubbles.chain',
  bigGroup: 'bubbles.big-group',
  rows: 'bubbles.rows',
  boom: 'bubbles.boom',
  undo: 'bubbles.undo',
} as const;
const MAX = new Set<string>([C.spare, C.avalanche, C.chain, C.bigGroup]);
export const COUNTERS: Counter[] = Object.values(C).map((name) => ({ name, kind: MAX.has(name) ? 'max' : 'sum' }));

/** Where the values come from; replaceable in tests. */
export type World = {
  save: { snapshot: () => { best: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean> }; starsOf: (lv: BubbleLevel) => number };
  campaign: () => BubbleLevel[];
  endless: () => BubbleLevel[];
  zenTotal: () => number;
  rushBest: () => number;
  /** The player's own levels (the editor's), whether an id is one of them (deleted ones too), the shared levels. */
  mine: () => { id: string; check?: { status: string }; copied?: boolean; publishedAt?: string }[];
  owns: (id: string) => boolean;
  shared: () => { id: string }[];
};
const defaultWorld = (): World => ({
  save: defaultSave, campaign: () => LEVELS, endless: () => endless.list(), zenTotal: () => arcade.zenTotal(), rushBest: () => arcade.rushBest(),
  mine: () => mine.list(), owns: (id) => mine.owns(id), shared: () => sharedLevels(),
});

export function bubblesSource(world: World = defaultWorld()): Source {
  return {
    game: 'bubbles',
    defs: DEFS,
    counters: COUNTERS,
    groups: GROUPS,
    ready: () => Promise.resolve(),
    values(ctx: Context) {
      const s = world.save.snapshot();
      const won = (l: BubbleLevel) => s.best[l.id] != null;
      const v: Record<string, number> = {};
      const campaign = world.campaign(), endlessLevels = world.endless();
      let campaignWon = 0, starry = 0, master = 0, flawless = 0, optimal = 0, endlessWon = 0, endlessMaster = 0;
      const perSpecial: Record<string, number> = {};
      for (const l of [...campaign, ...endlessLevels]) {
        if (!won(l)) continue;
        if (l.tier >= 5) master++;
        if (s.flawless[l.id]) flawless++;
        if (s.optimal[l.id]) optimal++;
        for (const f of featuresOf(l)) perSpecial[f] = (perSpecial[f] ?? 0) + 1;
      }
      for (const l of campaign) if (won(l)) { campaignWon++; if (world.save.starsOf(l) >= 3) starry++; }
      for (const l of endlessLevels) if (won(l)) { endlessWon++; if (l.tier >= 5) endlessMaster++; }
      v['bubbles.first-pop'] = campaignWon + endlessWon;
      v['bubbles.campaign'] = campaignWon;
      v['bubbles.starry'] = starry;
      v['bubbles.master'] = master;
      v['bubbles.flawless'] = flawless;
      v['bubbles.optimal'] = optimal;
      for (const { feat } of SPECIALS) v['bubbles.sp-' + feat] = perSpecial[feat] ?? 0;
      v['bubbles.endless'] = endlessWon;
      v['bubbles.endless-master'] = endlessMaster;
      v['bubbles.zen'] = world.zenTotal();
      v['bubbles.rush'] = Math.floor(world.rushBest() / 1000);
      const own = world.mine().filter((l) => !l.copied);
      v['bubbles.builder'] = own.filter((l) => l.check?.status === 'ok').length;
      v['bubbles.on-display'] = own.filter((l) => l.publishedAt).length;
      v['bubbles.favourite'] = ctx.community.bubblesSolvers;
      v['bubbles.explorer'] = world.shared().filter((l) => s.best[l.id] != null && !world.owns(l.id)).length;
      for (const name of Object.values(C)) v[name] = ctx.counter(name);
      v['bubbles.rethink'] = ctx.counter(C.undo);
      return v;
    },
  };
}

/** What one shot counts for (the engine's shot: popped, dropped, blasts, rows, bombs). */
export function shotDone(shot: { popped: number[]; dropped: number[]; blasts?: unknown[]; rows?: unknown[]; bombs?: unknown[] }, store: Achievements = defaultStore) {
  if (shot.dropped.length) store.raise(C.avalanche, shot.dropped.length);
  if (shot.popped.length) store.raise(C.bigGroup, shot.popped.length);
  if (shot.blasts?.length) store.raise(C.chain, shot.blasts.length);
  if (shot.rows?.length) store.bump(C.rows, shot.rows.length);
  if (shot.bombs?.length) store.bump(C.boom, shot.bombs.length);
}

/** What a win counts for: the shots left, and whether no bubble was swapped. */
export function levelWon(left: number, swapped: boolean, store: Achievements = defaultStore) {
  store.raise(C.spare, left);
  if (!swapped) store.bump(C.noSwap);
}

export const undone = (store: Achievements = defaultStore) => store.bump(C.undo);
