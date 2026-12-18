// The Bubbles editor's tools: what each places, which take the chosen colour, and what tapping a placed special again
// changes (a turning breaker's line, a countdown's shots, a chameleon's other colour). Their pictures come from the
// game's own renderer: one small board with a bubble of every tool, cut into icons.
import {
  BLAST, BOMB, CHAM, chameleon, CLEAR, CLOUD, COLORS, COUNT, COUNT_MAX, countdown, FLY, ICE, initialState, isCham, isCount, isTurn, KEY, loadLevel,
  LOCK, PAINT, ROW, STONE, TURN, WILD, cellChar, isBreaker, isIce, isKey, isLock, isFly,
} from '../core/engine.js';
import { createRenderer } from '../game/renderer.js';

export type ToolId = 'bubble' | 'erase' | 'stone' | 'clear' | 'blast' | 'wild' | 'bomb' | 'cloud' | 'paint' | 'breaker' | 'turn' | 'countdown' |
  'chameleon' | 'ice' | 'key' | 'lock' | 'firefly';

/** The tools in the palette's order; `title`: the string key of its name; `coloured`: it takes the chosen colour. */
export const TOOLS: { id: ToolId; title: string; coloured?: boolean }[] = [
  { id: 'bubble', title: 'tool.bubble', coloured: true },
  { id: 'erase', title: 'tool.erase' },
  { id: 'stone', title: 'feat.stone.title' },
  { id: 'blast', title: 'feat.blast.title' },
  { id: 'breaker', title: 'feat.breaker.title', coloured: true },
  { id: 'wild', title: 'feat.wild.title' },
  { id: 'bomb', title: 'feat.bomb.title' },
  { id: 'cloud', title: 'feat.cloud.title' },
  { id: 'turn', title: 'feat.turn.title' },
  { id: 'countdown', title: 'feat.countdown.title' },
  { id: 'chameleon', title: 'feat.chameleon.title', coloured: true },
  { id: 'ice', title: 'feat.ice.title', coloured: true },
  { id: 'clear', title: 'feat.clear.title' },
  { id: 'paint', title: 'feat.paint.title' },
  { id: 'key', title: 'tool.key', coloured: true },
  { id: 'lock', title: 'tool.lock', coloured: true },
  { id: 'firefly', title: 'feat.firefly.title', coloured: true },
];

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
 * The tools' pictures in colour c (data URLs; '' for the eraser), drawn by the game's renderer on a hidden board and
 * cut out bubble by bubble. Kept per colour and theme.
 */
export function toolPictures(c: number, theme: string): Record<ToolId, string> {
  const key = `${c}|${theme}`;
  const out = {} as Record<ToolId, string>;
  const cached = pictures.get(key);
  if (cached) { const all = JSON.parse(cached); for (const x of TOOLS) out[x.id] = all[x.id]; return out; }
  const tools = TOOLS.filter((x) => x.id !== 'erase');
  const W = 11;
  const rows = ['', ''];
  tools.forEach((x, k) => { const r = k < W ? 0 : 1; rows[r] += cellChar(toolValue(x.id, c)); });
  rows[0] = rows[0].padEnd(W, '.'); rows[1] = rows[1].padEnd(W - 1, '.');
  const L = loadLevel({ cols: W, rows, shots: 0, view: 4 });
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:660px;height:440px';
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
    tools.forEach((x, k) => {
      const row = k < W ? 0 : 1, col = k < W ? k : k - W;
      const cx = (0.5 + col + 0.5 + (row ? 0.5 : 0)) * unit, cy = (0.62 + row * 0.866) * unit;
      if (!g) return;
      g.clearRect(0, 0, size, size);
      g.save(); g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.clip();
      g.drawImage(canvas, cx - unit * 0.5, cy - unit * 0.5, unit, unit, 0, 0, size, size);
      g.restore();
      out[x.id] = cut.toDataURL();
    });
    r.destroy();
  } catch { /* no canvas here (tests): text labels only */ }
  stage.remove();
  out.erase = '';
  pictures.set(key, JSON.stringify(out));
  return out;
}
