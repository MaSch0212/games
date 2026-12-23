// The Bubbles editor's kinds of bubble: what each places, which take the chosen colour, and what tapping a placed special again
// changes (a turning breaker's line, a countdown's shots, a chameleon's other colour). Their pictures come from the
// game's own renderer: one small board with a bubble of every tool, cut into icons.
import {
  BLAST, BOMB, CHAM, chameleon, CLEAR, CLOUD, COLORS, COUNT, COUNT_MAX, countdown, FLY, ICE, initialState, isCham, isCount, isTurn, KEY, loadLevel,
  LOCK, PAINT, ROW, STONE, TURN, WILD, cellChar, isBreaker, isIce, isKey, isLock, isFly,
} from '../core/engine.js';
import { createRenderer } from '../game/renderer.js';

export type ToolId = 'bubble' | 'erase' | 'stone' | 'clear' | 'blast' | 'wild' | 'bomb' | 'cloud' | 'paint' | 'breaker' | 'turn' | 'countdown' |
  'chameleon' | 'ice' | 'key' | 'lock' | 'firefly';

/** The kinds of bubble in the palette's order: those that take the chosen colour, and those without one. */
export const COLOURED: ToolId[] = ['bubble', 'breaker', 'chameleon', 'ice', 'key', 'lock', 'firefly'];
export const PLAIN: ToolId[] = ['stone', 'blast', 'wild', 'bomb', 'cloud', 'turn', 'countdown', 'clear', 'paint'];
const KINDS = [...COLOURED, ...PLAIN];

const next = (c: number) => (c % COLORS) + 1;

/** The cell value a tool places, in colour c (1..6). */
export function toolValue(id: ToolId, c: number): number {
  switch (id) {
    case 'bubble': return c;
    case 'erase': return 0;
    case 'stone': return STONE;
    case 'clear': return CLEAR;
    case 'blast': return BLAST;
    case 'wild': return WILD;
    case 'bomb': return BOMB;
    case 'cloud': return CLOUD;
    case 'paint': return PAINT;
    case 'breaker': return ROW + c;
    case 'turn': return TURN;
    case 'countdown': return countdown(5);
    case 'chameleon': return chameleon(c, next(c));
    case 'ice': return ICE + c;
    case 'key': return KEY + c;
    case 'lock': return LOCK + c;
    case 'firefly': return FLY + c;
  }
}

/** The tool a cell value belongs to (the bubble's kind), or null for an empty cell. */
export function toolOf(v: number): ToolId | null {
  if (!v) return null;
  if (v <= COLORS) return 'bubble';
  if (v === STONE) return 'stone';
  if (v === CLEAR) return 'clear';
  if (v === BLAST) return 'blast';
  if (v === WILD) return 'wild';
  if (v === BOMB) return 'bomb';
  if (v === CLOUD) return 'cloud';
  if (v === PAINT) return 'paint';
  if (isBreaker(v)) return 'breaker';
  if (isTurn(v)) return 'turn';
  if (isCount(v)) return 'countdown';
  if (isCham(v)) return 'chameleon';
  if (isIce(v)) return 'ice';
  if (isKey(v)) return 'key';
  if (isLock(v)) return 'lock';
  if (isFly(v)) return 'firefly';
  return null;
}

/**
 * What tapping a placed special again turns it into: a turning breaker's next line, a countdown's one shot less (from
 * one back to COUNT_MAX), a chameleon's next other colour. null: the tool has no such step.
 */
export function cycled(v: number): number | null {
  if (isTurn(v)) return TURN + ((v - TURN + 1) % 3);
  if (isCount(v)) { const n = v - COUNT + 1; return countdown(n > 1 ? n - 1 : COUNT_MAX); }
  if (isCham(v)) {
    const c = Math.floor((v - CHAM) / 6) + 1;
    let d = ((v - CHAM) % 6) + 1;
    do d = next(d); while (d === c);
    return chameleon(c, d);
  }
  return null;
}

const pictures = new Map<string, string>();

/**
 * The kinds' pictures in colour c (data URLs), drawn by the game's renderer on a hidden board and
 * cut out bubble by bubble. Kept per colour and theme.
 */
export function toolPictures(c: number, theme: string): Record<string, string> {
  const key = `${c}|${theme}`;
  const out = {} as Record<string, string>;
  const cached = pictures.get(key);
  if (cached) { const all = JSON.parse(cached); for (const x of KINDS) out[x] = all[x]; return out; }
  // every second place of every second row: a breaker's beam and a bomb's fuse reach into the places beside them
  const W = 11, EACH = 6, at = (k: number) => ({ row: 2 * Math.floor(k / EACH), col: 2 * (k % EACH) });
  const cells = Array.from({ length: 2 * Math.ceil(KINDS.length / EACH) - 1 }, (_, r) => new Array<string>(r & 1 ? W - 1 : W).fill('.'));
  KINDS.forEach((x, k) => { const { row, col } = at(k); cells[row][col] = cellChar(toolValue(x, c)); });
  const rows = cells.map((r) => r.join(''));
  const L = loadLevel({ cols: W, rows, shots: 0, view: rows.length + 2 });
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:660px;height:660px';
  const canvas = document.createElement('canvas');
  stage.appendChild(canvas);
  document.body.appendChild(stage);
  try {
    const r = createRenderer(canvas, stage, L, { silent: true, follow: false });
    r.load({ ...initialState(L), top: 0 });
    // the renderer's room: the board between two walls (0.5 each) and, from the top, 0.62 to the first row's centre
    const unit = canvas.width / (W + 1);
    const size = 64, cut = document.createElement('canvas');
    cut.width = cut.height = size;
    const g = cut.getContext('2d');
    KINDS.forEach((x, k) => {
      const { row, col } = at(k);
      const cx = (0.5 + col + 0.5) * unit, cy = (0.62 + row * 0.866) * unit;
      if (!g) return;
      g.clearRect(0, 0, size, size);
      g.save(); g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.clip();
      g.drawImage(canvas, cx - unit * 0.5, cy - unit * 0.5, unit, unit, 0, 0, size, size);
      g.restore();
      out[x] = cut.toDataURL();
    });
    r.destroy();
  } catch { /* no canvas here (tests): text labels only */ }
  stage.remove();
  pictures.set(key, JSON.stringify(out));
  return out;
}
