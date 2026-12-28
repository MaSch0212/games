// The shapes of core/'s data, for TypeScript (core/ itself is plain JavaScript).

/** A level's layout (board.js has the format). */
export type Layout = { rows: string[]; parts: string[]; covers: string[]; lanes: string[]; room: number };

export type BoxPart = { letter: string; color: number; hidden: boolean; arrow: number; key: number; swap: boolean; geode: boolean; tie: string; gives?: undefined };
export type GiverPart = { letter: string; gives: 'feeder' | 'gear' | 'chest'; dir: number; colors: number[] };
export type Part = BoxPart | GiverPart;
/** p plate, c crate, g glass, l chain, b bolt, s double floor, d gate, k parcel */
export type CoverKind = 'p' | 'c' | 'g' | 'l' | 'b' | 's' | 'd' | 'k';
export type CoverPart = { kind: CoverKind; x: number; y: number; w: number; h: number; count: number; key: number; dir: number; layers: string[]; /** a parcel's */ color: number; /** a gate's at the start */ shut: boolean };
export type TrayPart = { color: number; hidden: boolean; lock: boolean; link: string };

/** swap: its number among the chameleons; half: the other cell of a big box; -1: none */
export type Box = { color: number; cell: number; hidden: boolean; arrow: number; key: number; geode: boolean; tie: number; swap: number; half: number };
export type Giver = { kind: 'feeder' | 'gear' | 'chest'; cell: number; dir: number; colors: number[]; first: number };
export type Cover = CoverPart & { cells: number[]; target: number; beside: Uint8Array; first: number };
export type Tray = { color: number; hidden: boolean; lock: boolean; lane: number; other: number };

export type Board = {
  /** what is wrong with the level (then there is nothing else) */
  errors?: string[];
  W: number; H: number; n: number; rows: string[]; wall: Uint8Array; solid: Uint8Array; tube: Uint8Array; twice: Uint8Array; at0: Uint8Array;
  boxes: Box[]; givers: Giver[]; covers: Cover[]; over: Uint8Array; lanes: Tray[][]; L: number; free: boolean; room: number;
  silver: number; keys: number; count: number; out: number; belt: number; pos: number; open: number; cov: number; giv: number; hue: number; swaps: number[]; cells: number; size: number;
  geodes: boolean; chests: boolean; gates: boolean; near: number[][];
};

export type State = { a: Uint8Array; peak: number; taps: number };
/** A tap: the number of the box. */
export type Tap = number;
/** What a tap did, in the order it happened. */
export type Happened = {
  opened: { box: number; cell: number; sets: number; color: number }[];
  /** the lanes whose front tray was filled */
  filled: number[]; unlocked: number[];
  /** double floors that came up */
  raised: number[];
  given: { box: number; from: number; cell: number }[];
  /** geodes among `opened` */
  burst: number[];
  /** gates that opened or shut, by cover (twice: shut and, as nothing else could be opened, open again); chameleons with another colour */
  turned: number[]; changed: number[];
};

export type Solved = { status: 'solved' | 'stuck' | 'unknown'; taps?: Tap[]; peak?: number; exact?: boolean };
export type Rating = { score: number; tier: number; features: string[] };
/** A level as it is kept: its layout with its par, tier and extras. */
export type Made = Layout & { par: number; tier: number; features: string[]; exact?: boolean };
export type Plan = { boxes: number[]; sides: number[][]; colors: number[]; lanes: number[]; room: number[]; amount: number; full?: number };
export type Generated = { level: Layout; rating: Rating; par: number; solution: Tap[]; off: number; exact: boolean };
