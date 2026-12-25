// What stands in a cell, as one integer: bits 0-2 the colour (1-7), 3-5 the kind, 6-7 the links of a chain or the hits a
// stone still takes, 8-13 a fuse's moves left, 14 a time jewel, or a stone's treasure. In a level's rows a cell is two characters:
//   first   a-g a jewel, * any jewel, P Prism, K key, S stone, T stone with a treasure, # no cell, _ empty
//   second  . plain, e Ember, b Thunder, u Aurora, l a lantern, x y one or two chains, t time, A-Z a fuse of 1-26; a stone's hits 1-3
export const GAP = -1, EMPTY = 0;
export const PLAIN = 0, EMBER = 1, THUNDER = 2, PRISM = 3, AURORA = 4, KEY = 5, STONE = 6, LANTERN = 7;
export const COLORS = 7, JEWELS = 'abcdefg';
const EXTRA = 1 << 14;

export const cell = (color, kind = PLAIN, holds = 0, fuse = 0, extra = false) => color | (kind << 3) | (holds << 6) | (fuse << 8) | (extra ? EXTRA : 0);
export const colorOf = (v) => (v > 0 ? v & 7 : 0);
export const kindOf = (v) => (v > 0 ? (v >> 3) & 7 : 0);
/** Chains on a jewel, or the hits a stone still takes. */
export const holdsOf = (v) => (v > 0 ? (v >> 6) & 3 : 0);
export const fuseOf = (v) => (v > 0 ? (v >> 8) & 63 : 0);
export const isStone = (v) => kindOf(v) === STONE;
export const hasTime = (v) => v > 0 && !isStone(v) && (v & EXTRA) !== 0;
export const hasTreasure = (v) => isStone(v) && (v & EXTRA) !== 0;
export const isKey = (v) => kindOf(v) === KEY;
export const isLantern = (v) => kindOf(v) === LANTERN;
export const isSpecial = (v) => { const k = kindOf(v); return k >= EMBER && k <= AURORA; };
export const chained = (v) => holdsOf(v) > 0 && !isStone(v);
/** Whether the player can move it. */
export const movable = (v) => v > 0 && !isStone(v) && !chained(v);
export const withHolds = (v, n) => (v & ~(3 << 6)) | (n << 6);
export const withFuse = (v, n) => (v & ~(63 << 8)) | (n << 8);
export const withColor = (v, c) => (v & ~7) | c;
export const withKind = (v, k) => (v & ~(7 << 3)) | (k << 3);

const KIND_CHARS = { e: EMBER, b: THUNDER, u: AURORA, l: LANTERN };
/** Two characters to a cell. `*` has no colour yet: the level draws one (a plain one looks EMPTY until then). */
export function parseCell(s) {
  const [a, b = '.'] = s;
  if (a === '#') return GAP;
  if (a === '_') return EMPTY;
  if (a === 'P') return cell(0, PRISM);
  if (a === 'K') return cell(0, KEY);
  if (a === 'S' || a === 'T') return cell(0, STONE, Math.min(3, Math.max(1, Number(b) || 1)), 0, a === 'T');
  const color = JEWELS.indexOf(a) + 1;
  if (!color && a !== '*') throw new Error(`Jewels: unknown cell "${s}"`);
  if (b === '.') return cell(color);
  if (KIND_CHARS[b]) return cell(color, KIND_CHARS[b]);
  if (b === 'x' || b === 'y') return cell(color, PLAIN, b === 'x' ? 1 : 2);
  if (b === 't') return cell(color, PLAIN, 0, 0, true);
  if (b >= 'A' && b <= 'Z') return cell(color, PLAIN, 0, b.charCodeAt(0) - 64);
  throw new Error(`Jewels: unknown cell "${s}"`);
}
export function cellText(v) {
  if (v === GAP) return '##';
  if (v === EMPTY) return '__';
  const k = kindOf(v);
  if (k === PRISM) return 'P.';
  if (k === KEY) return 'K.';
  if (k === STONE) return (hasTreasure(v) ? 'T' : 'S') + holdsOf(v);
  const a = colorOf(v) ? JEWELS[colorOf(v) - 1] : '*';
  if (k) return a + { [EMBER]: 'e', [THUNDER]: 'b', [AURORA]: 'u', [LANTERN]: 'l' }[k];
  if (chained(v)) return a + (holdsOf(v) > 1 ? 'y' : 'x');
  if (hasTime(v)) return a + 't';
  return a + (fuseOf(v) ? String.fromCharCode(64 + Math.min(26, fuseOf(v))) : '.');
}
