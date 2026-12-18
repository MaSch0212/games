export type LevelDef = {
  id: string;
  rows: string[];
  par: number;
  score: number;
  tier: number;
  label: string;
  mech: string[];
  /** Number shown for endless levels. */
  n?: number;
  name?: string;
  /** an Endless level made with "Play custom": its settings, so "New level" after it makes another like it */
  custom?: EndlessSettings;
};

/** mix: no feats means a random mix of features ("New level"); false, none at all ("Play custom", the editor). */
export type EndlessSettings = { size: string; difficulty: string; feats: string[]; mix?: boolean };

/** What the solver found for a layout (core/check.js), as stored with a player's own level. */
export type Check =
  | { status: 'ok'; par: number; score: number; tier: number; label: string; mech: string[] }
  | { status: 'unsolvable' | 'unknown' | 'invalid' };

/** A level the player built in the editor. Without check it has not been checked yet. */
export type MyLevel = {
  id: string;
  name: string;
  rows: string[];
  check?: Check;
  /** This device's clock in milliseconds at the last change: the newer edit wins when syncing. */
  updatedAt: number;
  deleted?: boolean;
  /** Set once published: the level can no longer be changed. */
  publishedAt?: string;
  author?: string;
  /**
   * Made from a level the player did not build from scratch (a campaign, endless or shared level, or a copy of one):
   * the editor never shows its best solution, whatever is changed later. It is never taken away again.
   */
  copied?: boolean;
};

/** A level another player published. */
export type SharedLevel = {
  id: string; name: string; author: string; rows: string[];
  par: number; score: number; tier: number; label: string; mech: string[]; publishedAt: string;
};
