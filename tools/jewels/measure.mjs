// How the shipped campaign plays: for each difficulty how often the casual, the keen and the crafty player (core/solver.js; that
// one goes for special jewels) win, with two and three stars and the Gem Cutter badge, and what they lose by, on games the generator did not see.
//   node tools/jewels/measure.mjs            --games N (40) each a level, --cores N, --list: a line for each level too
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { loadLevel, MOVE_BONUS } from '../../web/src/jewels/core/engine.js';
import { TIERS } from '../../web/src/jewels/core/generator.js';
import { makeRng } from '../../web/src/jewels/core/random.js';
import { CASUAL, CRAFTY, KEEN, stroll } from '../../web/src/jewels/core/solver.js';

const arg = (name, otherwise) => { const at = process.argv.indexOf(name); return at > 0 ? Number(process.argv[at + 1]) : otherwise; };
const levels = JSON.parse(readFileSync(fileURLToPath(new URL('../../server/internal/catalog/data/jewels.json', import.meta.url)), 'utf8'));

function measure(i, games) {
  const def = levels[i], L = loadLevel(def), rng = makeRng(0x2f6e2b1 + i), out = { i };
  for (const [name, player] of Object.entries({ casual: CASUAL, keen: KEEN, crafty: CRAFTY })) {
    const stars = [0, 0, 0, 0];
    let late = 0, craft = 0;
    for (let n = 0; n < games; n++) {
      const won = stroll(L, rng, def.moves + 60, player); // who needs longer has run out of moves, the rest lost a fuse or a lantern
      if (!won) { stars[0]++; continue; }
      if (won.moves.length > def.moves) { stars[0]++; late++; continue; }
      if (won.crafted >= def.craft) craft++;
      const score = won.score + (def.moves - won.moves.length) * MOVE_BONUS;
      stars[score >= def.stars[2] ? 3 : score >= def.stars[1] ? 2 : 1]++;
    }
    out[name] = { win: 1 - stars[0] / games, two: (stars[2] + stars[3]) / games, three: stars[3] / games, craft: craft / games, late: late / games, doom: (stars[0] - late) / games };
  }
  return out;
}
if (!isMainThread) parentPort.on('message', (i) => parentPort.postMessage(measure(i, workerData.games)));
else {
  const todo = levels.flatMap((l, i) => (l.goals.clear ? [] : [i])), results = [], games = arg('--games', 40), all = levels.length;
  await Promise.all(Array.from({ length: arg('--cores', Math.max(1, os.availableParallelism() - 2)) }, () => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { games } });
    const next = () => { const i = todo.shift(); if (i == null) void worker.terminate().then(done); else worker.postMessage(i); };
    worker.on('message', (r) => { results.push(r); next(); });
    worker.on('error', fail);
    next();
  })));
  results.sort((a, b) => a.i - b.i);
  const mean = (list, of) => list.reduce((n, x) => n + of(x), 0) / Math.max(1, list.length), pct = (v) => `${Math.round(v * 100)} %`.padStart(5);
  const line = (p) => `win ${pct(p.win)}  2★ ${pct(p.two)}  3★ ${pct(p.three)}  Gem Cutter ${pct(p.craft)}  out of moves ${pct(p.late)}  fuse, lantern ${pct(p.doom)}`;
  const sum = (list, name) => Object.fromEntries(['win', 'two', 'three', 'craft', 'late', 'doom'].map((k) => [k, mean(list, (r) => r[name][k])]));
  if (process.argv.includes('--list')) for (const r of results) console.log(`${String(r.i + 1).padStart(3)} ${TIERS[levels[r.i].tier - 1].label.padEnd(6)} ${levels[r.i].features.join('+').padEnd(20)} ${String(levels[r.i].moves).padStart(2)} moves  ${line(r.casual)}`);
  console.log(`${results.length} of ${all} levels (without puzzles), ${games} games each`);
  TIERS.forEach((T, t) => {
    const of = results.filter((r) => levels[r.i].tier === t + 1);
    console.log(`${T.label.padEnd(6)} ${String(of.length).padStart(3)} levels, ${mean(of, (r) => levels[r.i].moves).toFixed(0)} moves, ${mean(of, (r) => levels[r.i].craft).toFixed(1)} for the Gem Cutter badge; hardest for the casual player: ${pct(Math.min(...of.map((r) => r.casual.win)))}`);
    for (const name of ['casual', 'keen', 'crafty']) console.log(`   ${name.padEnd(6)} ${line(sum(of, name))}`);
  });
}
