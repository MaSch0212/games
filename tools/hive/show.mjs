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
  solved?.steps.forEach((s, i) => s.cells.forEach((c) => stepOf.set(c, { n: i + 1, level: s.level, depth: s.depth })));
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
      const tag = b.open[c] ? 'start' : s ? `${s.n}·L${s.level}${s.depth > 1 ? '*' : ''}` : '?';
      const hard = s && s.level > 1;
      svg += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-family="sans-serif" font-size="7" fill="${hard ? '#ff6b6b' : '#c8b8a0'}">${tag}</text>`;
    }
  }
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
  html += `<p style="font-size:12px;opacity:.8">steps: single ${r.stats.l1}, pairs ${r.stats.l2}, trials ${r.stats.l3} (nested ${r.stats.l3d2}); line clues ${b.lines.length}</p>`;
  html += draw(level, false);
  if (flag('solution')) html += ' ' + draw(level, true);
  html += '</section>';
}
writeFileSync(out, html + '</body>');
console.log(`${levels.length} level(s) -> ${out}`);
