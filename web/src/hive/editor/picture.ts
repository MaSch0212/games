// A small picture of a Hive comb for the Workshop's cards and the share dialog: every cell a flat hexagon (wax for a
// cap, amber for open honey, dark comb for an open empty cell), gaps left out. Data URLs, kept per comb and size.
const SQ3 = Math.sqrt(3);
const cache = new Map<string, string>();
const COLOURS = { cap: '#e7c46f', honey: '#f3a621', comb: '#4d3624', edge: '#7a5a22' };

/** The picture of a comb of rows (core/rules.js) at most `size` CSS px wide and tall; '' where there is no canvas. */
export function combPicture(rows: string[], size: number): string {
  const key = `${size}|${rows.join('/')}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  let url = '';
  try {
    const h = rows.length, w = rows[0]?.length ?? 0;
    const bw = 1.5 * (w - 1) + 2, bh = SQ3 * (h + 0.5);
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const u = Math.min(size / bw, size / bh) * dpr;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(bw * u)); canvas.height = Math.max(1, Math.ceil(bh * u));
    const g = canvas.getContext('2d');
    if (g) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === '.' || ch == null) continue;
        const cx = (1 + 1.5 * x) * u, cy = SQ3 * (y + 0.5 + 0.5 * (x & 1)) * u, r = u * 0.94;
        g.beginPath();
        for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
        g.closePath();
        g.fillStyle = ch === 'H' ? COLOURS.honey : ch === 'E' ? COLOURS.comb : COLOURS.cap;
        g.fill();
        g.lineWidth = Math.max(1, u * 0.08); g.strokeStyle = COLOURS.edge; g.stroke();
      }
      url = canvas.toDataURL();
    }
  } catch { /* no canvas here (tests) */ }
  cache.set(key, url);
  return url;
}
