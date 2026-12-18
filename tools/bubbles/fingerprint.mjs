// Bubbles: a similarity fingerprint of a level and a distance between two (docs/bubbles-generator.md: under 0.12 two
// levels are twins, under 0.3 look-alikes). Any grid size; mirror-invariant: a level and its mirror image are the same
// level here.
const W0 = (cols, r) => (r & 1 ? cols - 1 : cols);

export function fingerprint(def, s = null) {
  const cols = def.cols ?? 11, rows = def.rows, H = rows.length;
  const occ = (r, c) => r >= 0 && c >= 0 && r < H && c < rows[r].length && rows[r][c] !== '.';
  // first screen silhouette (11 rows: what the player sees first is the bottom LOW_ROW+1 rows; the top rows if short)
  const top = Math.max(0, H - 11), sil = [], silM = [];
  for (let r = top; r < top + 11; r++) for (let c = 0; c < cols; c++) {
    const w = W0(cols, r), on = c < w && occ(r, c), onM = c < w && occ(r, w - 1 - c);
    sil.push(on ? 1 : 0); silM.push(onM ? 1 : 0);
  }
  // width profile over the whole height (8 buckets) and where the mass sits across (centre of mass, spread)
  const prof = [];
  for (let k = 0; k < 8; k++) {
    const a = Math.floor((k * H) / 8), b = Math.max(a + 1, Math.floor(((k + 1) * H) / 8));
    let n = 0; for (let r = a; r < b && r < H; r++) n += rows[r].replace(/\./g, '').length / W0(cols, r);
    prof.push(n / (b - a));
  }
  // colour texture: same-colour neighbour share (across, down-left, down-right), group size histogram, colours
  let same = 0, tot = 0, edge = 0, cells = 0, sym = 0;
  const gsz = [];
  const seen = new Set();
  const nb = (r, c) => { const o = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]; };
  for (let r = 0; r < H; r++) for (let c = 0; c < rows[r].length; c++) {
    const v = rows[r][c]; if (v === '.') continue;
    cells++; if (c === 0 || c === W0(cols, r) - 1) edge++;
    if (rows[r][W0(cols, r) - 1 - c] === v) sym++;
    for (const [rr, cc] of nb(r, c).slice(1, 6)) if (occ(rr, cc)) { tot++; if (rows[rr][cc] === v) same++; }
    if (!/[1-6]/.test(v) || seen.has(r * 64 + c)) continue;
    let n = 0; const st = [[r, c]]; seen.add(r * 64 + c);
    while (st.length) { const [a, b] = st.pop(); n++; for (const [rr, cc] of nb(a, b)) if (occ(rr, cc) && rows[rr][cc] === v && !seen.has(rr * 64 + cc)) { seen.add(rr * 64 + cc); st.push([rr, cc]); } }
    gsz.push(n);
  }
  const gh = [0, 0, 0, 0]; for (const n of gsz) gh[n === 1 ? 0 : n === 2 ? 1 : n <= 6 ? 2 : 3]++;
  const colours = new Set(rows.join('').replace(/[^1-6]/g, '')).size;
  return {
    sil, silM, prof,
    tex: [same / Math.max(1, tot), ...gh.map((x) => x / Math.max(1, gsz.length)), edge / Math.max(1, cells), sym / Math.max(1, cells)],
    height: H, colours, play: s ? [s.dropShare, s.top1, s.tail] : null,
  };
}

const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; } return u ? i / u : 1; };

/** Distance in [0, ~1]: 0 the same level. Parts: silhouette 0.45, profile 0.2, texture 0.2, height 0.05, play 0.1. */
export function distance(A, B) {
  const sil = 1 - Math.max(iou(A.sil, B.sil), iou(A.sil, B.silM));
  const prof = A.prof.reduce((s, x, k) => s + Math.abs(x - B.prof[k]), 0) / 8;
  const tex = A.tex.reduce((s, x, k) => s + Math.abs(x - B.tex[k]), 0) / A.tex.length * 2;
  const h = Math.min(1, Math.abs(A.height - B.height) / 12);
  const play = A.play && B.play ? A.play.reduce((s, x, k) => s + Math.abs(x - B.play[k]), 0) / 1.5 : 0;
  return 0.45 * sil + 0.2 * Math.min(1, prof * 2) + 0.2 * Math.min(1, tex) + 0.05 * h + 0.1 * Math.min(1, play);
}
