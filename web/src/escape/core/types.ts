// The shapes of core/'s data, for TypeScript (core/ itself is plain JavaScript).

/** A level's layout (board.js has the format). */
export type Layout = { rows: string[]; blocks: string[]; kinds: string[]; exits: string[] };

export type Kind = { letter: string; color: number; inner: number; ice: number; fuse: number; crate: number; axis: '' | 'h' | 'v'; key: boolean; lock: boolean };
export type Block = Kind & { cells: number[]; w: number; h: number; shape: number; at: number };
export type Exit = { letter: string; color: number; other: number; shutter: '' | 'o' | 'c'; count: number; ice: number; lock: boolean; cells: number[]; across: boolean };
export type Lane = { dir: number; exit: number; cells: number[] };

export type Board = {
  /** what is wrong with the level (then there is nothing else) */
  errors?: string[];
  W: number; H: number; n: number; rows: string[]; floor: Uint8Array; walls: Uint8Array; mat: Uint8Array; paint: Uint8Array; exitAt: Int16Array;
  exits: Exit[]; blocks: Block[]; shapes: { cells: number[]; w: number; h: number; lanes: (Lane[] | null)[]; ways: { p: number; lane: Lane }[]; edges: number[][] }[];
  need: number; keys: number; shutters: boolean; changes: boolean; counts: boolean; fuses: boolean; paints: boolean; mats: boolean; layers: boolean;
};

export type State = { pos: Int16Array; skin: Uint8Array; used: Uint8Array; moves: number; out: number };
/** [block, place], and the direction when it goes through an exit from there */
export type Move = [number, number] | [number, number, number];
/** What a move did. */
export type Happened = { exit?: number; left?: boolean; peeled?: boolean; painted?: number };

export type Solved = { status: 'solved' | 'stuck' | 'unknown'; states: number; moves?: Move[]; par?: number; extra?: number };
export type Rating = { score: number; tier: number; extra: number; looked: number; fails: number; features: string[] };
export type Plan = { sides: number[][]; colors: number[]; fill: number[]; big: number };
export type Generated = { level: Layout; rating: Rating; solution: Move[]; par: number; off: number; exact: boolean };
/** A level as it is kept: its layout with its par, tier and extras. */
export type Made = Layout & { par: number; tier: number; features: string[]; exact?: boolean };
