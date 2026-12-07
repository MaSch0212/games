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
export type Lab = { sets: LabSet[]; ratings: Record<string, LabRating> };

export type EndlessSettings = { size: string; difficulty: string; feats: string[] };
