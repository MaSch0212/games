// Line clue tabs as rectangles: whether two would touch.

/** A tab's corners (board units): w × h (default 1 × 0.72) about its centre, turned by rot. */
function corners(t, pad) {
  const w = (t.w ?? 1) / 2 + pad, h = (t.h ?? 0.72) / 2 + pad, c = Math.cos(t.rot), s = Math.sin(t.rot);
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [t.x + a * c - b * s, t.y + a * s + b * c]);
}

/** How far below its face a tab's side shows (renderer.js draws it there). */
export const TAB_DROP = 0.16;

/**
 * Whether two tabs touch, each grown by `pad`: a face on the other's face or on its side set down below it (where
 * only the sides meet, the lower tab is drawn last and covers the other's side).
 */
export function tabsOverlap(p, q, pad = 0.04) {
  const down = (t) => ({ ...t, y: t.y + TAB_DROP });
  return rectsOverlap(p, q, pad) || rectsOverlap(p, down(q), pad) || rectsOverlap(down(p), q, pad);
}

function rectsOverlap(p, q, pad) {
  const P = corners(p, pad), Q = corners(q, pad);
  for (const poly of [P, Q]) for (let i = 0; i < 4; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % 4], nx = y1 - y2, ny = x2 - x1;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of P) { const v = x * nx + y * ny; a0 = Math.min(a0, v); a1 = Math.max(a1, v); }
    for (const [x, y] of Q) { const v = x * nx + y * ny; b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
