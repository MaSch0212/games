// The shapes of core/'s data, for TypeScript (core/ itself is plain JavaScript).

/** A level's layout (board.js has the format). */
export type Layout = { rows: string[]; parts: string[]; covers: string[]; lanes: string[]; room: number };

export type BoxPart = { letter: string; color: number; /** the other two colours of a mixed box */ mix: number[] | null; /** with moon marbles */ moon: boolean; hidden: boolean; arrow: number; key: number; swap: boolean; geode: boolean; tie: string; gives?: undefined };
export type GiverPart = { letter: string; gives: 'feeder' | 'gear' | 'chest'; dir: number; colors: number[] };
export type Part = BoxPart | GiverPart;
/** p plate, c crate, g glass, l chain, b bolt, s double floor, d gate, k parcel, r roller, n cat */
export type CoverKind = 'p' | 'c' | 'g' | 'l' | 'b' | 's' | 'd' | 'k' | 'r' | 'n';
export type CoverPart = { kind: CoverKind; x: number; y: number; w: number; h: number; count: number; key: number; dir: number; layers: string[]; /** a parcel's */ color: number; /** a gate's at the start */ shut: boolean; /** the directions of a cat's trail */ steps: number[] };
/** two: the other colour of a tray for two, wool: which one lies over it (1 to 3); 0: none */
export type TrayPart = { color: number; two: number; hidden: boolean; lock: boolean; ice: boolean; wool: number; link: string };

/** swap: its number among the chameleons; half: the other cell of a big box; -1: none */
export type Box = { color: number; mix: number[] | null; moon: boolean; cell: number; hidden: boolean; arrow: number; key: number; geode: boolean; tie: number; swap: number; half: number };
export type Giver = { kind: 'feeder' | 'gear' | 'chest'; cell: number; dir: number; colors: number[]; first: number };
export type Cover = CoverPart & { cells: number[]; target: number; beside: Uint8Array; /** a roller's cells, counted from its head */ rank: Uint8Array; first: number };
export type Tray = { color: number; two: number; hidden: boolean; lock: boolean; ice: boolean; wool: number; lane: number; other: number };

export type Board = {
  /** what is wrong with the level (then there is nothing else) */
  errors?: string[];
  W: number; H: number; n: number; rows: string[]; wall: Uint8Array; solid: Uint8Array; tube: Uint8Array; /** how many times the marbles of a box in each cell come out (1, above a doubler 2) */ times: Uint8Array; /** played by the doubler's rule of before 2026-12-29 */ legacy: boolean; past: Int8Array | null; at0: Uint8Array;
  boxes: Box[]; givers: Giver[]; covers: Cover[]; over: Uint8Array; lanes: Tray[][]; L: number; free: boolean; room: number;
  silver: number; keys: number; count: number; out: number; belt: number; pos: number; open: number; cov: number; giv: number; hue: number; swaps: number[]; cells: number; size: number;
  geodes: boolean; chests: boolean; gates: boolean; /** the number of the cat's cover, or -1 */ cat: number; /** all the moons there are, in threes */ moons: number; icy: boolean; near: number[][];
};

export type State = { a: Uint8Array; peak: number; taps: number };
/** A tap: the number of the box. */
export type Tap = number;
/** What a tap did, in the order it happened. */
export type Happened = {
  opened: { box: number; cell: number; sets: number; color: number; /** what it poured: colour, threes */ pours: [number, number][] }[];
  /** the lanes whose front tray was filled */
  filled: number[]; unlocked: number[];
  /** double floors that came up */
  raised: number[];
  given: { box: number; from: number; cell: number }[];
  /** geodes among `opened` */
  burst: number[];
  /** gates that opened or shut, by cover (twice: shut and, as nothing else could be opened, open again); chameleons with another colour */
  turned: number[]; changed: number[];
  /** the steps of the cat, from cell to cell (two: nothing else could be opened, so it went on) */
  walked: { from: number; to: number }[];
  /** rollers wound up by a cell; wool that came off (1 to 3); how much of the moons went, when all were there */
  rolled: number[]; unwound: number[]; collected: number;
  /** cracks in the ice of a lane's tray, and how many trays the lanes to its left and right had filled then */
  iced: { lane: number; tray: number; beside: [number, number] }[];
};

export type Solved = { status: 'solved' | 'stuck' | 'unknown'; taps?: Tap[]; peak?: number; exact?: boolean };
export type Rating = { score: number; tier: number; features: string[] };
/** A level as it is kept: its layout with its par, tier and extras. */
export type Made = Layout & { par: number; tier: number; features: string[]; exact?: boolean };
export type Plan = { boxes: number[]; sides: number[][]; colors: number[]; lanes: number[]; room: number[]; amount: number; full?: number };
export type Generated = { level: Layout; rating: Rating; par: number; solution: Tap[]; off: number; exact: boolean };
