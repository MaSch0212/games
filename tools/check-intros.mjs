// Verifies the hand-built intro levels: solvable, only the intended feature, and the feature actually matters.
// "matters" = replacing the feature tiles by plain floor changes (shortens) the optimal solution.
// Usage: node tools/check-intros.mjs [--show]
import { INTROS } from './intros.mjs';
import { parseLevel } from '../games/sokoban/engine.js';
import { solve } from './solver.mjs';
import { classify } from './classify.mjs';

const show = process.argv.includes('--show');
const STRIP = { ice: /~/g, arrow: /[\^v<>]/g, tele: /[123]/g, door: /[xX]/g, hole: /O/g };
const COLOR = { A: '$', B: '$', C: '$', a: '.', b: '.', c: '.' };

function plain(rows, feat) {
  return rows.map((r) => {
    if (feat === 'color') return r.replace(/[ABCabc]/g, (m) => COLOR[m]);
    return r.replace(STRIP[feat], ' ');
  });
}

let bad = 0;
for (const [feat, levels] of Object.entries(INTROS)) {
  levels.forEach((rows, i) => {
    const L = parseLevel(rows);
    const tag = `${feat} #${i + 1}`;
    if (L.errors.length) { bad++; console.log(tag, 'ERRORS', L.errors); return; }
    const r = solve(L, { maxStates: 2000000 });
    if (!r.solvable) { bad++; console.log(tag, 'UNSOLVABLE', r.exhausted ? '(proven)' : '(capped)'); return; }
    const c = classify({ states: r.states, pushes: r.pushes, boxes: L.start.bp.length, used: r.used });
    let matters = '-';
    if (feat !== 'basic') {
      const L2 = parseLevel(plain(rows, feat));
      const r2 = L2.errors.length ? null : solve(L2, { maxStates: 2000000 });
      matters = r2?.solvable ? (r2.moves !== r.moves ? `yes (without it: ${r2.moves})` : 'NO') : 'yes (unsolvable without)';
    }
    const onlyFeat = feat === 'basic' ? L.mech.length === 0 : L.mech.every((m) => m === feat);
    const ok = onlyFeat && !matters.startsWith('NO');
    if (!ok) bad++;
    console.log(`${tag}: par ${r.moves}, score ${c.score} ${c.label}, features [${L.mech}], matters: ${matters}${ok ? '' : '   <-- FIX'}`);
    if (show) console.log('   ' + r.path.map((d) => 'udlr'[d]).join(''));
  });
}
process.exit(bad ? 1 : 0);
