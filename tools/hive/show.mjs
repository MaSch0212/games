// Draws Hive levels as an HTML page of SVGs, for looking at the generator's output (and the polish rounds).
//
//   node tools/hive/show.mjs <levels.json> [--out page.html] [--solution]
//   node tools/hive/show.mjs --gen <tier>,<w>,<h>,<seed>[,<feature>+<feature>...] [--out page.html] [--solution]
//
// levels.json holds one level or a list. Each level is drawn as the player sees it at the start: wax caps, open honey
// and open empty cells with their clues, line clues on their cells' top edges. --solution adds a second drawing with
// every cell uncovered and, on each cell, the solver's step that decided it (1 single clue, 2 two clues, 3 trial,
// 3* nested trial), so a reader can follow how the level is meant to be solved.
import { readFileSync, writeFileSync } from 'node:fs';
import { rate } from '../../web/src/hive/core/classify.js';
import { FEATURES } from '../../web/src/hive/core/features.js';
import { generate } from '../../web/src/hive/core/generator.js';
import { APART, HIDDEN, RADIUS, TOGETHER, clueValue, parse } from '../../web/src/hive/core/rules.js';
import { solve } from '../../web/src/hive/core/solver.js';
import { badgesOf, patchEdges } from '../../web/src/hive/game/patches.js';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const opt = (name) => { const i = args.indexOf('--' + name); return i < 0 ? null : args[i + 1]; };
const out = opt('out') ?? 'hive-levels.html';

let levels;
if (opt('gen')) {
  const [tier, w, h, seed, feats] = opt('gen').split(',');
  const features = feats ? feats.split('+') : FEATURES;
  const g = generate({ w: +w, h: +h, tier: +tier, features, seed: +seed });
  if (!g) { console.error('no level'); process.exit(1); }
  levels = [{ ...g.level, id: `gen ${opt('gen')}` }];
} else {
  const data = JSON.parse(readFileSync(args.find((a) => !a.startsWith('--') && a !== out), 'utf8'));
  levels = Array.isArray(data) ? data : data.levels ?? [data];
}

const R = 20, S3 = Math.sqrt(3);
const C = { wax: '#f2d27a', waxEdge: '#c99a2e', honey: '#e8930c', honeyEdge: '#9a5a05', empty: '#3b2a20', emptyEdge: '#1f1510', text: '#fff6e0', dark: '#3b2a20', line: '#7a4a10' };

const hexPath = (cx, cy) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i; return `${(cx + R * 0.94 * Math.cos(a)).toFixed(1)},${(cy + R * 0.94 * Math.sin(a)).toFixed(1)}`; }).join(' ');
const centre = (x, y) => [R * 2.4 + x * 1.5 * R, R * 1.8 + (y + (x & 1) * 0.5) * S3 * R];
const label = (v, mod) => (mod === HIDDEN ? '?' : mod === TOGETHER ? `{${v}}` : mod === APART ? `-${v}-` : `${v}`);
const EDGE = { s: -90, se: -150, sw: -30 }; // where the clue sits: above the top edge, the upper-left or upper-right edge

function draw(level, solution) {
  const b = parse(level);
  const solved = solution ? solve(b) : null;
  const stepOf = new Map();
  solved?.steps.forEach((s, i) => s.cells.forEach((c) => stepOf.set(c, { n: i + 1, level: s.level, grade: s.grade, depth: s.depth })));
  const W = R * 4.8 + (b.w - 1) * 1.5 * R, H = R * 3.4 + (b.h + 0.5) * S3 * R;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(0)}" height="${H.toFixed(0)}" style="background:#2a1d14">`;
  for (let c = 0; c < b.n; c++) {
    const [x, y] = b.pos[c];
    const [cx, cy] = centre(x, y);
    const open = solution || b.open[c];
    const fill = !open ? C.wax : b.honey[c] ? C.honey : C.empty;
    const edge = !open ? C.waxEdge : b.honey[c] ? C.honeyEdge : C.emptyEdge;
    svg += `<polygon points="${hexPath(cx, cy)}" fill="${fill}" stroke="${edge}" stroke-width="2"/>`;
    if (open) {
      const m = b.mark[c];
      const show = b.honey[c] ? m === RADIUS : true;
      if (show) svg += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="${b.honey[c] ? C.dark : C.text}">${label(clueValue(b, { kind: 'cell', cell: c }), b.honey[c] ? 0 : m)}</text>`;
    }
    if (solution) {
      const s = stepOf.get(c);
      const tag = b.open[c] ? 'start' : s ? `${s.n}·G${s.grade ?? s.level}${s.depth > 1 ? '*' : ''}` : '?';
      const hard = s && s.level > 1;
      svg += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-family="sans-serif" font-size="7" fill="${hard ? '#ff6b6b' : '#c8b8a0'}">${tag}</text>`;
    }
  }
  // patches as the game draws them: a dark border, fainter seams inside, the honey count on its badge
  const at = (bx, by) => [R * 2.4 + R * bx, R * 1.8 + R * by];
  const seg = ([x1, y1, x2, y2], colour, width) => { const [a, b2] = at(x1, y1), [c, d] = at(x2, y2); return `<line x1="${a.toFixed(1)}" y1="${b2.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`; };
  const badges = b.patches.length ? badgesOf(b) : [];
  b.patches.forEach((p, i) => {
    const { outer, inner } = patchEdges(b, p);
    for (const e of inner) svg += seg(e, 'rgba(226,190,104,0.9)', 4);
    for (const e of outer) svg += seg(e, '#120a04', 4);
  });
  b.patches.forEach((p, i) => {
    const [bx, by] = at(badges[i].x, badges[i].y);
    const v = p.cells.reduce((k, c) => k + b.honey[c], 0);
    svg += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(R * 0.44).toFixed(1)}" fill="#120a04" stroke="#a9864f" stroke-width="1.5"/><text x="${bx.toFixed(1)}" y="${(by + 4.5).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#ffd77a">${v}</text>`;
  });
  for (const l of b.lines) {
    const [x, y] = b.pos[l.cell];
    const [cx, cy] = centre(x, y);
    const a = (EDGE[l.dir] * Math.PI) / 180, d = R * 1.25;
    const tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
    const rot = EDGE[l.dir] + 90;
    svg += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rot} ${tx.toFixed(1)} ${ty.toFixed(1)})" font-family="sans-serif" font-size="12" font-weight="bold" fill="#ffd77a">${label(clueValue(b, { kind: 'line', line: l }), l.mod)}</text>`;
  }
  return svg + '</svg>';
}

let html = `<!doctype html><meta charset="utf-8"><title>Hive levels</title><body style="background:#1a120c;color:#f2e6d0;font-family:sans-serif">`;
for (const level of levels) {
  const b = parse(level);
  const r = rate(b);
  let honey = 0;
  for (let c = 0; c < b.n; c++) honey += b.honey[c];
  html += `<section style="margin:16px 0"><h3>${level.id ?? ''} · ${level.w}×${level.h} · tier ${r.tier} (stored ${level.tier ?? '-'}) · score ${r.score} · ${b.n} cells, ${honey} honey · stars ${JSON.stringify(level.stars ?? null)}</h3>`;
  html += `<p style="font-size:12px;opacity:.8">steps by grade 1-5: ${r.stats.g.slice(1, 6).join(' / ')}, beyond the ladder ${r.stats.g[6]}; line clues ${b.lines.length}; patches ${b.patches.length}${b.patches.length ? ` (cells ${b.patches.map((p) => p.cells.length).join(', ')})` : ''}</p>`;
  html += draw(level, false);
  if (flag('solution')) html += ' ' + draw(level, true);
  html += '</section>';
}
writeFileSync(out, html + '</body>');
console.log(`${levels.length} level(s) -> ${out}`);
