// Stamp library: hand-drawn hex pixel-art motifs that hang from a ceiling.
// Art is written as it looks: even rows have W tokens, odd rows W-1 tokens (indented by one space, half a bubble).
// Tokens: '.' empty, A B C D colour roles (A main body, B second, C chains/strings/stems, D accents), s stone,
// '*' a special slot (the composer or a later pass may put a rainbow/blast/bomb there; otherwise it becomes role D).
// A stamp is placed at an even row offset (parity kept) and any column offset; mirroring keeps the hex geometry.
// Row 0 of a stamp is its hook: the cells there attach to the ceiling or to a chain.

const RAW = {
  chandelier: `
. . . . . s . . . . .
 . . . . C C . . . .
. . . . . C . . . . .
 . . . . C C . . . .
. . A A A B A A A . .
 . A . . B B . . A .
. C . . . B . . . C .
 C C . . . . . . C C
. D . . . . . . . D .`,
  lantern: `
. . . s . . .
 . . C C . .
. . A A A . .
 . B B B B .
. B C C C B .
 B C D D C B
. B C C C B .
 . B B B B .
. . . A . . .`,
  bell: `
. . . . s . . . .
 . . . A A . . .
. . . A A A . . .
 . . A B B A . .
. . A B B B A . .
 . A B B B B A .
. A B B B B B A .
 A A A A A A A A
. . . . C . . . .`,
  jellyfish: `
. . . A A A . . .
 . A A B A A . .
. A A A A A A A .
 A A A A A A A A
. C . C . C . C .
 C . C . C . C .
. C . C . C . C .
 . C . . . C . C`,
  grapes: `
. . . s . . .
 . . C B . .
. . A A B . .
 . A A A A .
. A A D A A .
 . A A A A .
. . A A A . .
 . . A A . .
. . . A . . .`,
  bat: `
. . . . . C . . . . .
 . . . . C C . . . .
. . . . A A A . . . .
 B . . A D D A . . B
. B B B A A A B B B .
 . B B B A A B B B .
. . B . B A B . B . .
 . . . . B B . . . .`,
  key: `
. . . s . . .
 . . B B . .
. . B . B . .
 . . B B . .
. . . A . . .
 . . . A . .
. . . A A . .
 . . . A . .
. . . A A A .`,
  fish: `
. . . . s . . . .
 . . . . C . . .
. . . . C . . . .
 . . . A A . . .
. . . A A A . . .
 . . A D A A . .
. . A A B A A . .
 . . A B B A . .
. . . A B A . . .
 . . . A A . . .
. . . . A . . . .
 . . . B B . . .
. . B B . B B . .`,
  icicles: `
A A A A A A A A A A A
 A A A A A A A A A A
. A B . A A B . A B .
 . B . . A B . . B .
. . B . . B . . . B .
 . . . . B . . . . .
. . . . . B . . . . .`,
  curtain: `
s B B B B B B B B B s
 A A B B B B B B A A
A A A . . . . . A A A
 A A . . . . . . A A
A A C . . . . . C A A
 A A . . . . . . A A
A A A . . . . . A A A
 A A A . . . . A A A`,
  spider: `
. . . . C . . . .
 . . . C C . . .
. . . . C . . . .
 B . . A A . . B
. B . A A A . B .
 . B A D D A B .
B . A A A A A . B
 B A A A A A A B
B . . A A A . . B`,
  mobile: `
. . . . . s . . . . .
 . . . . C C . . . .
. . C C C C C C C . .
 . . C . C . . C . .
. . A . . C . . B . .
 . A A . D D . B B .
. . A . D D D . B . .
 . . . . D D . . . .`,
  heart: `
. . . . s . . . .
 . . . C C . . .
. . . . C . . . .
 . A A C . A A .
. A B A A A A A .
 A A A A A A A A
. A A A A A A A .
 . A A A A A A .
. . A A A A A . .
 . . . A A . . .
. . . . A . . . .`,
  bluebell: `
. . . C . . .
 . . C . . .
. . . C . . .
 . . B C . .
. . . C . . .
 . . A A . .
. . A D A . .
 . . A A . .`,
  sunflower: `
. . . . C . . . .
 . . . C C . . .
. . . B C . . . .
 . . A A A A . .
. . A D D D A . .
 . A D * D D A .
. . A D D D A . .
 . . A A A A . .`,
  mushroom: `
. . . C C C . . .
 . . . C C . . .
. . . C C C . . .
 A A A A A A A A
A A B A A A B A A
 A A A A B A A A
. A B A A A A A .
 . . A A A A . .
. . . A A A . . .`,
  balloons: `
. . . . . s . . . . .
 . . . . C C . . . .
. . . . C C C . . . .
 . . . C . C . C . .
. . . C . . C . C . .
 . . A A . C . D D .
. . A A A . C D D D .
 . . A A . B B D D .
. . . . . B B B . . .
 . . . . . B B . . .`,
  anchor: `
. . . . s . . . .
 . . . B B . . .
. . . B . B . . .
 . . . B B . . .
. . A A A A A . .
 . . . A A . . .
. . . . A . . . .
 A . . A A . . A
. A . . A . . A .
 . A A A A A A .
. . . A A A . . .`,
  moon: `
. . . s . . .
 . . A A . .
. . A A . . .
 . A A . . .
. A A . . . .
 . A A . . .
. . A A . . .
 . . A A A .
. . . . . . .`,
  ornament: `
. . . s . . .
 . . s s . .
. . A A A . .
 . A A A A .
. B B B B B .
 D B D B D B
. B B B B B .
 . A A A A .
. . A A A . .
 . . . . . .`,
  cherries: `
. . . . B B . . .
 . . . C C . . .
. . . C . C . . .
 . . C . . C . .
. . C . . . C . .
 . A A . . D D .
. A A A . D D D .
 . A A . . D D .`,
  umbrella: `
. . s . . . .
 . . C . . .
. . . C . . .
 . . . C . .
. . . . C . .
 . . . C . .
. A A B A A .
 A A B B A A
A A B A B A A`,
  chimes: `
. . . . . s . . . . .
 . . . . C C . . . .
. C C C C C C C C C .
 A . . B . . C . . D
. A . . B . . C . D .
 A . . B . . . . . D
. A . . . . . . . . .
 A . . . . . . . . .`,
  garland: `
s . . . . . . . . . s
 C . . . . . . . . C
. C . . . . . . . C .
 . C . . . . . . C .
. . C C . . . C C . .
 . . A C C C C B . .
. . A A . D . B B . .
 . . . . D D . . . .`,
  beehive: `
. . . C C . .
 . . . C . .
. . A A A . .
 . B B B B .
. A A A A A .
 B B B B B B
. A A * A A .
 . B B B B .
. . A A A . .`,
  birdcage: `
. . . . s . . . .
 . . . C C . . .
. . . A A A . . .
 . . A C . A . .
. . A . B . A . .
 . A . . . . A .
. A . . . . . A .
 . A . . . . A .
. A A A A A A A .
 . . A A A A . .`,
  bulb: `
. . . s . . .
 . . C . . .
. . . C . . .
 . . C . . .
. . . C . . .
 . . B B . .
. . A A A . .
 . A A A A .
. . A A A . .
 . . A A . .`,
  ghost: `
. . . A A . .
 . . A A A .
. . A A A A .
 . A D A D A
. A A A A A .
 A A A A A A
A A A A A A A
 A . A . A A`,
  cloudRain: `
. . A A A . . . . . .
 . A A A A A A . . .
. A A A A A A A A . .
 A A A A A A A A A A
. . B . . B . . B . .
 . B . . B . . . B .
. . . . . B . . . . .`,
  octopus: `
. . . A A A . . .
 . . A A A A . .
. . A D A D A . .
 . A A A A A A .
. . A A A A A . .
 . B . B . B B .
. B . B . . B . .
 B . . B . . B .`,
  pinecone: `
. . . C . . .
 . . C C . .
. . A B A . .
 . B A B A .
. A B A B A .
 . B A B A .
. . A B A . .
 . . B A . .
. . . A . . .`,
  tassel: `
. . s . .
 . C C .
. . C . .
 . B B .
. A A A .
 A A A A
A A D A A
 A A A A
A . A . A`,
  pearls: `
. s .
 A A
. B .
 A A
. B .
 A A
. D .`,
  sock: `
. s . . .
 A A . .
. A A . .
 A B . .
. A A . .
 A A . .
A A A A .
 B B B B`,
  carrot: `
. C . C .
 . C C .
A A A A .
 A A A .
. A A A .
 . A A .
. . A . .`,
  raindrop: `
. . A . .
 . A A .
. A A A .
 A A A A
A A B A A
 A A A A
. A A A .`,
  acorn: `
. . s . .
 . C C .
C C C C C
 C C C C
. A A A .
 A A A A
. A A A .
 . A A .
. . A . .`,
};

export const ROLES = 'ABCDs*';

/** Parses art into { name, w, h, cells: [[r, c, role]] }. Throws when a row has the wrong width. */
function parse(name, art) {
  const lines = art.split('\n').filter((l) => l.trim().length);
  const rows = lines.map((l) => l.trim().split(/\s+/));
  const w = rows[0].length;
  const cells = [];
  rows.forEach((toks, r) => {
    const want = r & 1 ? w - 1 : w;
    if (toks.length !== want) throw new Error(`${name}: row ${r} has ${toks.length} tokens, wants ${want}`);
    toks.forEach((t, c) => { if (t !== '.') { if (!ROLES.includes(t)) throw new Error(`${name}: bad token ${t}`); cells.push([r, c, t]); } });
  });
  let h = rows.length;
  while (h > 0 && !cells.some(([r]) => r === h - 1)) h--;
  // trim empty columns on the left (a whole-column shift keeps the hex geometry) and on the right
  const k = Math.min(...cells.map(([, c]) => c));
  for (const cell of cells) cell[1] -= k;
  const tw = Math.max(...cells.map(([r, c]) => (r & 1 ? c + 2 : c + 1)));
  return { name, w: tw, h, cells };
}

// hex neighbours in a frame where even rows start at x=0.5 and odd rows at x=1 (the board's own convention)
export const nbs = (r, c) => { const o = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]; };

/** Whether every cell of the stamp hangs from its row 0. */
export function hangsFromTop(st) {
  const key = (r, c) => r * 64 + c;
  const set = new Set(st.cells.map(([r, c]) => key(r, c)));
  const seen = new Set(), stack = [];
  for (const [r, c] of st.cells) if (r === 0) { seen.add(key(r, c)); stack.push([r, c]); }
  while (stack.length) { const [r, c] = stack.pop(); for (const [a, b] of nbs(r, c)) { const k = key(a, b); if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push([a, b]); } } }
  return seen.size === set.size;
}

/** The stamp mirrored left-right (hex geometry kept: even row c -> w-1-c, odd row c -> w-2-c). */
export function mirrorStamp(st) {
  return { ...st, name: st.name + "'", cells: st.cells.map(([r, c, t]) => [r, r & 1 ? st.w - 2 - c : st.w - 1 - c, t]) };
}

export function render(st) {
  const g = [];
  for (let r = 0; r < st.h; r++) g.push(new Array(r & 1 ? st.w - 1 : st.w).fill('·'));
  for (const [r, c, t] of st.cells) g[r][c] = t;
  return g.map((row, r) => (r & 1 ? ' ' : '') + row.join(' ')).join('\n');
}

export const STAMPS = Object.entries(RAW).map(([n, a]) => {
  const st = parse(n, a);
  st.hooks = st.cells.filter(([r]) => r === 0).length;
  st.size = st.cells.length;
  st.symmetric = (() => { const m = mirrorStamp(st); const k = (x) => x.map(([r, c, t]) => `${r},${c},${t}`).sort().join(';'); return k(m.cells) === k(st.cells); })();
  return st;
});
export const byName = Object.fromEntries(STAMPS.map((s) => [s.name, s]));
