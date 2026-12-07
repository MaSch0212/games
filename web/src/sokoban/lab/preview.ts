const COL: Record<string, string> = { '#': '#262c3d', ' ': '#1b1f2b', '~': '#2b4a66', O: '#05060a', x: '#3a3f55', y: '#3a3f55', z: '#3a3f55', X: '#6b5b3a', Y: '#6b5b3a', Z: '#6b5b3a' };
const HUE: Record<string, string> = { A: '#ff7b7b', B: '#7ec8ff', C: '#5ed39a' };
/** A small picture of a level. Returns the canvas even where no 2D context exists (tests). */
export function drawPreview(rows: string[]): HTMLCanvasElement {
  const w = rows[0].length, h = rows.length, size = Math.min(22, Math.floor(260 / w), Math.floor(220 / h));
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w * size; c.height = h * size;
  if (!g) return c;
  const txt = (ch: string, x: number, y: number, col: string) => { g.fillStyle = col; g.font = `bold ${size * 0.62}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x * size + size / 2, y * size + size / 2 + 1); };
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    g.fillStyle = COL[ch] ?? COL[' '];
    g.fillRect(x * size, y * size, size, size);
    if (ch !== '#') { g.strokeStyle = '#232838'; g.strokeRect(x * size + 0.5, y * size + 0.5, size - 1, size - 1); }
    const cx = x * size + size / 2, cy = y * size + size / 2;
    if (ch === '.' || ch === '+') { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(cx, cy, size * 0.18, 0, 7); g.fill(); }
    if ('abc'.includes(ch)) { g.strokeStyle = HUE[ch.toUpperCase()]; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, size * 0.26, 0, 7); g.stroke(); g.lineWidth = 1; }
    if (ch === '$' || ch === '*' || 'ABC'.includes(ch)) { g.fillStyle = HUE[ch] ?? '#d9954a'; g.fillRect(x * size + 3, y * size + 3, size - 6, size - 6); }
    if (ch === '@' || ch === '+') { g.fillStyle = '#7ec8ff'; g.beginPath(); g.arc(cx, cy, size * 0.32, 0, 7); g.fill(); }
    if (ch === 'O') { g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, size * 0.36, 0, 7); g.fill(); }
    if ('^v<>'.includes(ch)) txt(({ '^': '↑', v: '↓', '<': '←', '>': '→' } as Record<string, string>)[ch], x, y, '#9aa3bd');
    if ('xyz'.includes(ch)) txt(ch.toUpperCase(), x, y, '#ffb547');
    if ('XYZ'.includes(ch)) { g.strokeStyle = '#ffb547'; g.strokeRect(x * size + 3.5, y * size + 3.5, size - 7, size - 7); txt(ch, x, y, '#ffb547'); }
    if ('123'.includes(ch)) txt(ch, x, y, '#c58bff');
  }));
  return c;
}

