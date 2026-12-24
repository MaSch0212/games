// What a game tells the shared overview about itself (web/src/<game>/ui/). The overview never asks which game it is:
// what only one game has is a view of its own, or a field that the others leave out.
import type { JSX } from 'solid-js';
import type { createLevelFilters, NextGoal } from '../LevelFilters';

/** Any game's level: only the game itself looks into it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyLevel = any;
export type LoadState = 'loading' | 'ok' | 'failed';
/** How a level was solved: `tip` (silver stars, no badges), `first` and `second`: the game's two badges. */
export type LevelResult = { stars: number; tip?: boolean; first?: boolean; second?: boolean };
/** `mark`: a difficulty beyond the five, with a sign of its own. */
export type LevelTier = { tier: number; name: string; mark?: 'extreme' | 'unfair' };

/** One view of the overview: what stands first (beside the rest on wide screens), the rest, and what stands in the bar beside More on a phone on its side. */
export type View = { aside?: () => JSX.Element; main: () => JSX.Element; corner?: () => JSX.Element };
/** `id`: its name in the address (#rush). `name`: in the switch of its tab, when that has several. */
export type HubView = {
  id: string; name: string; make: (hub: Hub) => View;
  /** its tab opens on the next view instead, while this one has nothing to show (asked when the tab is chosen; its address still opens it) */
  skip?: () => boolean;
};

export type CampaignLevels = {
  list: () => AnyLevel[];
  state: () => LoadState;
  retry: () => void;
  playable: (i: number) => boolean;
  /** the first level still to be solved */
  next: () => number;
  /** a level that teaches something has a coloured corner; `text` says it */
  lesson?: { is: (l: AnyLevel) => boolean; text: string };
  /** the first `until` levels are an introduction, which ends with a line that says so */
  intro?: { until: number; text: string };
};

export type HubGame = {
  id: string;
  title: string;
  /** a small sign at the title (Beta) */
  mark?: string;
  /** '/crates' */
  path: string;
  /** the names of the two badges; the filter's names for the solved levels without them, each with a line that says why; what Next up says for the second. `whyStars`: the same line for 3 stars, where the usual one is not enough */
  badges: { first: string; second: string; notFirst: string; whyFirst: string; notSecond: string; whySecond: string; goSecond: string; whyStars?: string };
  done: (l: AnyLevel) => boolean;
  /** null: not solved yet */
  result: (l: AnyLevel) => LevelResult | null;
  tier: (l: AnyLevel) => LevelTier;
  /** begun and kept as it was left */
  inPlay?: (l: AnyLevel) => boolean;
  /** the level as an image ('' where nothing can be drawn), in the theme that is shown; as it was left when `inPlay` */
  picture: (l: AnyLevel) => string;
  /** whether a level still misses what the filter or Next up asks for */
  missing: (goal: NextGoal, l: AnyLevel) => boolean;
  /** made while the Levels tab is shown */
  levels: () => CampaignLevels;
  /** on Levels, beside today's challenge: a holiday that is on (HolidayCard), the year in review (SeasonCard); on an upright tablet in place of the totals */
  season?: () => JSX.Element;
  /** today's challenge: whether it is there and still open, and the days in a row */
  today: () => { waiting: boolean; solved: boolean; days: number } | null;
  /** asks the server for what is new; called when the overview opens */
  refresh: () => void;
  challenges: HubView[];
  endless: HubView[];
  workshop: HubView[];
  help: (close: () => void) => JSX.Element;
  /** what lies over the page on every tab: a message of the game's own; it places itself and covers no tab */
  over?: (hub: Hub) => JSX.Element;
};

export type Hub = {
  game: HubGame;
  /** the level filter, kept in the address; shared by all tabs that show levels */
  filters: ReturnType<typeof createLevelFilters<AnyLevel>>;
  /** opens a view by its name in the address ('' for Levels) */
  go: (view: string) => void;
  /** coming back from a page opened here: the list goes where it was, and nowhere else */
  returned: boolean;
  /** runs `then` once the page is back where it was left, for what scrolls by itself then (missing in examples) */
  settled?: (then: () => void) => void;
};
