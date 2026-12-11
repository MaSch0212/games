export type LevelDef = {
  id: string;
  rows: string[];
  par: number;
  score: number;
  tier: number;
  label: string;
  mech: string[];
  /** Number shown for endless and lab levels. */
  n?: number;
  name?: string;
};

export type LabLevel = LevelDef & { model: string; idea?: string; want?: string; broken?: boolean; pushes: number; boxes: number; rating?: LabRating };
export type LabRating = { score: number; notes: string };
export type LabSet = {
  key: string;
  title: string;
  specs?: { size: string; feats: string; want: string }[];
  columns: { id: string; label: string }[];
  levels: LabLevel[];
};
export type Lab = { sets: LabSet[] };

export type EndlessSettings = { size: string; difficulty: string; feats: string[] };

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
};

/** A level another player published. */
export type SharedLevel = {
  id: string; name: string; author: string; rows: string[];
  par: number; score: number; tier: number; label: string; mech: string[]; publishedAt: string;
};
