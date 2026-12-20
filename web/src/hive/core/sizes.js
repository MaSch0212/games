// Board sizes per tiling: the octagon or block board that stands in for a hexagon board of w × h (campaign, Endless and
// daily sizes are given in hexagons). About as many cells and the same shape on screen, clamped to the tiling's
// largest board. Octagon boards are in doubled coordinates (w and h odd), blocks in units.
import { geometryOf } from './tilings/index.js';

const S3 = Math.sqrt(3);
/** Cells per unit of a packed block comb (measured on full boards: single squares 64 % of the area, see pack.js). */
const CELLS_PER_UNIT = 0.77;

/** About how many cells a full board of the tiling holds. */
export function cellsOn(tiling, w, h) {
  if (tiling === 'oct') return ((w + 1) / 2) * ((h + 1) / 2) + ((w - 1) / 2) * ((h - 1) / 2);
  if (tiling === 'blocks') return w * h * CELLS_PER_UNIT;
  return w * h;
}

/** Width over height on screen. */
const aspectOf = (tiling, w, h) => (tiling === 'oct' ? (w + 1) / (h + 1) : tiling === 'blocks' ? w / h : (1.5 * w + 0.5) / (S3 * (h + 0.5)));

/**
 * The tiling's board for a hexagon board of w × h.
 * @returns {{ w: number, h: number }}
 */
export function sizeFor(tiling, w, h) {
  if (tiling === 'hex' || !tiling) return { w, h };
  const { maxW, maxH } = geometryOf({ tiling, w: 1, h: 1 });
  const cells = w * h, aspect = aspectOf('hex', w, h), step = tiling === 'oct' ? 2 : 1;
  let best = { w: 0, h: 0 }, bestBad = Infinity;
  for (let W = step === 2 ? 3 : 2; W <= maxW; W += step) for (let H = step === 2 ? 3 : 2; H <= maxH; H += step) {
    const bad = Math.abs(Math.log(cellsOn(tiling, W, H) / cells)) + Math.abs(Math.log(aspectOf(tiling, W, H) / aspect));
    if (bad < bestBad) { bestBad = bad; best = { w: W, h: H }; }
  }
  return best;
}
