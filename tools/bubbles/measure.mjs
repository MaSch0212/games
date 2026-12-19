// Measures the Bubbles generator (docs/bubbles-generator.md, "Checks to run after a change"). Run it before and after
// a change to the generator, the structure pass, the special placement, the judge or tiers.js, and compare.
//   node tools/bubbles/measure.mjs [--n 200] [--tiers 1,2,3,4,5] [--feature blast] [--mix stone] [--bomb] [--tutorial]
//        candidates (seeds 1..n per tier, in parallel): accept rate and why, time per candidate, par, greedy gap,
//        drop share, tail, setup shots, the largest one-group clear, the special test, and the look (fingerprint)
//   ... --specials blast,ice [--goal fireflies] [--powers] [--heavy | --noheavy] [--counts blast=8,ice=12]
//        a combination of specials (the first is the main one): also how many of each were asked for and are left
//        in accepted levels, and the share of them the solution sets off
//   node tools/bubbles/measure.mjs --levels       the shipped campaign (server/internal/catalog/data/bubbles.json)
//   node tools/bubbles/measure.mjs --endless [--n 20] [--tiers ...]   Endless: time to a level on one core
//   node tools/bubbles/measure.mjs --segments [--n 400]               Zen and Rush segments: time and usable share
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { segmentRows } from '../../web/src/bubbles/core/arcade.js';
import { SPECIALS } from '../../web/src/bubbles/core/features.js';
import { generateLevel } from '../../web/src/bubbles/core/endless-gen.js';
import { featuresOf, initialState, loadLevel } from '../../web/src/bubbles/core/engine.js';
import { play, solutionStructure } from '../../web/src/bubbles/core/judge.js';
import { countKinds, specialTest } from '../../web/src/bubbles/core/specials.js';
import { parse, shares } from '../../web/src/bubbles/core/structure.js';
import { LABELS } from '../../web/src/bubbles/core/tiers.js';
import { validate } from './assemble.mjs';
import { distance, fingerprint } from './fingerprint.mjs';
import { createPool } from './pool.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const flag = (k) => process.argv.includes('--' + k);
const N = +arg('n', flag('endless') ? 20 : flag('segments') ? 400 : 200);
const TIERS = arg('tiers', '1,2,3,4,5').split(',').map(Number);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))] : NaN; };
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');
const pct = (k, n) => (n ? `${Math.round((100 * k) / n)} %` : '-');

/** The look of a set of levels: nearest fingerprint distance, first-screen overlap, edge columns, mirrored shapes. */
function look(levels) {
  const fps = levels.map((l) => l.fp ?? fingerprint(l));
  const nn = fps.map((a, i) => Math.min(...fps.map((b, j) => (i === j ? 9 : distance(a, b)))));
  const mask = (rows) => { const m = new Set(); rows.slice(Math.max(0, rows.length - 11)).forEach((r, i) => [...r].forEach((ch, j) => ch !== '.' && m.add(i * 11 + j))); return m; };
  const ms = levels.map((l) => mask(l.rows));
  const iou = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i); };
  const nnIou = ms.map((a, i) => Math.max(...ms.map((b, j) => (i === j ? 0 : iou(a, b)))));
  let edge = 0, all = 0, mirrored = 0;
  for (const l of levels) {
    for (const r of l.rows) [...r].forEach((ch, j) => { if (ch === '.') return; all++; if (j === 0 || j === r.length - 1) edge++; });
    if (l.rows.every((r) => { const s = r.replace(/[^.]/g, '#'); return s === [...s].reverse().join(''); })) mirrored++;
  }
  const seq = fps.slice(1).map((a, i) => distance(a, fps[i]));
  return `look: fingerprint nearest mean ${f2(mean(nn))}, twins (<0.12) ${nn.filter((x) => x < 0.12).length}, look-alikes (<0.3) ${nn.filter((x) => x < 0.3).length}`
    + `, look-alike neighbours ${seq.filter((x) => x < 0.3).length}; first-screen overlap nearest mean ${f2(mean(nnIou))}, above 0.8: ${nnIou.filter((x) => x > 0.8).length}`
    + `; edge-column share ${f2(edge / Math.max(1, all))} (even: about 0.19); shapes exactly mirrored ${mirrored} of ${levels.length}`;
}

/**
 * Per special kind: asked for (mean over candidates that got that far; heavy: the share asked with heavy counts), left
 * in accepted levels (mean, min-max) and the share of them the kept solution sets off.
 */
function specialsLine(rs, ok) {
  const kinds = [...new Set(rs.flatMap((r) => Object.keys(r.want ?? {})))];
  if (!kinds.length) return 'specials: none';
  return 'specials: ' + kinds.map((k) => {
    const asked = rs.filter((r) => r.want?.[k] != null);
    const heavy = asked.filter((r) => r.style?.[k] === 'heavy').length;
    const left = ok.map((r) => countKinds(r.level.rows)[k] ?? (k === 'pegs' ? r.level.pegs?.length ?? 0 : 0));
    const used = ok.map((r) => r.uses?.[k]?.share).filter((x) => x != null);
    return `${k} asked ${f2(mean(asked.map((r) => r.want[k])))}${heavy ? ` (heavy ${pct(heavy, asked.length)})` : ''} left ${f2(mean(left))} (${Math.min(...left, 99)}-${Math.max(...left, 0)}) used ${f2(mean(used))}`;
  }).join(' | ');
}

/** Gap, structure and look of judged levels (accepted candidates or shipped levels). */
function playLine(list) {
  const gaps = list.map((x) => x.gap).filter((x) => x != null);
  return `par ${f2(mean(list.map((x) => x.par)))} (p10 ${q(list.map((x) => x.par), 0.1)}, p90 ${q(list.map((x) => x.par), 0.9)}), shots - par ${f2(mean(list.map((x) => x.shots - x.par)))}`
    + ` | greedy gap 0 / 1 / 2+: ${pct(gaps.filter((g) => g === 0).length, gaps.length)} / ${pct(gaps.filter((g) => g === 1).length, gaps.length)} / ${pct(gaps.filter((g) => g >= 2).length, gaps.length)}`
    + ` | drop share ${f2(mean(list.map((x) => x.s.dropShare)))}, tail ${f2(mean(list.map((x) => x.s.tail)))}, setup shots ${f2(mean(list.map((x) => x.s.setup)))}, biggest shot ${f2(mean(list.map((x) => x.s.top1)))}`
    + ` | largest one-group clear mean ${f2(mean(list.map((x) => x.largest)))}, 0.75 or more: ${list.filter((x) => x.largest >= 0.75).length}`;
}

async function candidates() {
  const opts = { feature: arg('feature', null), mix: arg('mix', null), bomb: flag('bomb'), tutorial: flag('tutorial'), stones: !flag('nostones') };
  if (arg('specials', null)) opts.specials = arg('specials').split(',');
  if (arg('goal', null)) opts.goal = arg('goal');
  if (flag('powers')) opts.powers = true;
  if (flag('heavy') || flag('noheavy')) opts.heavy = flag('heavy');
  if (arg('counts', null)) opts.counts = Object.fromEntries(arg('counts').split(',').map((x) => x.split('=')).map(([k, v]) => [k, +v]));
  console.log(`candidates: seeds 1..${N} per tier, ${JSON.stringify(opts)}`);
  const pool = createPool();
  const t0 = Date.now();
  for (const tier of TIERS) {
    const jobs = [];
    for (let s = 1; s <= N; s += 2) jobs.push(pool.run('candidates', tier, [s, s + 1].filter((x) => x <= N), { ...opts, mode: 'light' }));
    const rs = (await Promise.all(jobs)).flat();
    const ok = rs.filter((r) => r.ok), why = {};
    for (const r of rs) for (const w of r.why) why[w] = (why[w] ?? 0) + 1;
    const accepted = ok.map((r) => ({ ...r.level, gap: r.gap, s: r.s, largest: r.largest, fp: fingerprint(r.level, r.s) }));
    const stages = {};
    for (const r of rs) for (const [k, v] of Object.entries(r.t)) stages[k] = (stages[k] ?? 0) + v;
    const totalS = rs.reduce((a, r) => a + r.ms, 0) / 1000;
    console.log(`\n${LABELS[tier - 1]} (tier ${tier}): accepted ${ok.length} of ${rs.length} (${pct(ok.length, rs.length)}), ms per candidate ${Math.round(mean(rs.map((r) => r.ms)))} (p90 ${Math.round(q(rs.map((r) => r.ms), 0.9))}), s per accepted ${f2(totalS / Math.max(1, ok.length))}`);
    console.log('  ms per stage per candidate: ' + Object.entries(stages).map(([k, v]) => `${k} ${Math.round(v / rs.length)}`).join(', '));
    console.log('  rejected: ' + Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
    if (!accepted.length) continue;
    console.log('  ' + playLine(accepted));
    console.log('  ' + specialsLine(rs, ok));
    if (opts.feature) {
      const tests = ok.map((r) => r.test).filter(Boolean);
      const judged = rs.filter((r) => r.test);
      console.log(`  special test: passed ${pct(judged.filter((r) => r.test.pass).length, judged.length)} of judged, greedy's first shot sets it off ${pct(judged.filter((r) => r.test.greedyFirst).length, judged.length)}, points share of its shots (accepted) ${f2(mean(tests.map((x) => x.share)))}`);
    }
    console.log('  ' + look(accepted));
  }
  console.log(`\n${Math.round((Date.now() - t0) / 1000)} s on ${pool.size} workers`);
  await pool.close();
}

function shipped() {
  const file = fileURLToPath(new URL('../../server/internal/catalog/data/bubbles.json', import.meta.url));
  const sols = JSON.parse(readFileSync(fileURLToPath(new URL('./levels/solutions.json', import.meta.url)), 'utf8'));
  const levels = JSON.parse(readFileSync(file, 'utf8')).map((l) => ({ ...l, solution: sols[l.id].solution, motifs: sols[l.id].motifs }));
  console.log(`${levels.length} levels: ${file}`);
  const rows = levels.map((l) => {
    const L = loadLevel({ ...l, shots: Math.max(80, l.shots + 20) });
    const g = play(L, 'greedy', 1);
    const s = solutionStructure(L, l.solution);
    const fs = featuresOf(l);
    const main = SPECIALS.includes(l.chapter) ? l.chapter : null;
    const test = main && fs.includes(main) ? specialTest(l, l.solution, main, l.tier) : null;
    return { ...l, gap: (g.won ? g.shots : 99) - l.par, s, largest: shares(parse(l.rows)).largest, test, check: validate(l, 32), cells: initialState(L).left };
  });
  for (const tier of TIERS) {
    const list = rows.filter((x) => x.tier === tier);
    if (!list.length) continue;
    console.log(`\n${LABELS[tier - 1]} (tier ${tier}): ${list.length} levels, bubbles ${Math.round(mean(list.map((x) => x.cells)))}, rows ${f2(mean(list.map((x) => x.rows.length)))}`);
    console.log('  ' + playLine(list));
    console.log(`  casual (32 games on other seeds): win ${f2(mean(list.map((x) => x.check.win)))}, 3 stars ${f2(mean(list.map((x) => x.check.three)))}, 2 stars ${f2(mean(list.map((x) => x.check.two)))}`);
  }
  const feat = rows.filter((x) => x.test);
  console.log(`\nfeature chapters: special test passed ${feat.filter((x) => x.test.pass).length} of ${feat.length}, points share of the special's shots ${f2(mean(feat.map((x) => x.test.share)))}`);
  const motifs = {};
  for (const l of levels) for (const m of l.motifs ?? []) motifs[m] = (motifs[m] ?? 0) + 1;
  console.log(`motifs: ${Object.keys(motifs).length} distinct, most used ${Math.max(0, ...Object.values(motifs))} times; ceilings ${JSON.stringify(levels.reduce((a, l) => ({ ...a, [l.ceil]: (a[l.ceil] ?? 0) + 1 }), {}))}`);
  console.log(look(levels));
}

function endless() {
  console.log(`Endless: ${N} levels per tier on one core (the game runs up to 4 workers)`);
  for (const target of TIERS) {
    const ms = [], exact = [], tries = [];
    for (let k = 0; k < N; k++) {
      const t0 = Date.now();
      const lv = generateLevel({ target, seed0: 7919 * (k + 1) * target });
      ms.push(Date.now() - t0); exact.push(lv?.exact ? 1 : 0); tries.push(lv?.tries ?? 0);
    }
    console.log(`${LABELS[target - 1]}: exact ${pct(exact.reduce((a, b) => a + b, 0), N)}, ms p50 ${q(ms, 0.5)} p90 ${q(ms, 0.9)} max ${Math.max(...ms)}, tries p50 ${q(tries, 0.5)}`);
  }
}

function segments() {
  console.log(`Zen and Rush segments: ${N} seeds per tier`);
  for (const tier of TIERS) {
    const ms = [];
    let ok = 0;
    for (let k = 1; k <= N; k++) {
      const t0 = performance.now();
      if (segmentRows(k * 104729, tier)) ok++;
      ms.push(performance.now() - t0);
    }
    console.log(`${LABELS[tier - 1]}: usable ${pct(ok, N)}, ms per try p50 ${f2(q(ms, 0.5))} p90 ${f2(q(ms, 0.9))} max ${f2(Math.max(...ms))}`);
  }
}

if (flag('levels')) shipped();
else if (flag('endless')) endless();
else if (flag('segments')) segments();
else await candidates();
