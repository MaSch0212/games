// Plays a Hive level in text, one move at a time, as a player would: for testers (people or agents) who judge how hard
// a level is without the app. The board is shown as a map of cell numbers and a list of the clues in sight, each with
// the cells it counts; a move says a covered cell is honey or empty, and a wrong one is a mistake (the cell stays
// covered), as in the game (core/game.js).
//
//   node tools/hive/play.mjs start <session> <levels.json> <index>   a level of the file (a list, or { levels }; JSON
//                                                                    or base64 JSON)
//   node tools/hive/play.mjs show <session>
//   node tools/hive/play.mjs mark <session> <cell> honey|empty [<cell> honey|empty ...]
//
// The session file keeps the level encoded, so the solution is not read by accident; nothing in the output tells the
// level's rating, par or stars.
import { readFileSync, writeFileSync } from 'node:fs';
import { guess, honeyLeft, isWon, newPlay } from '../../web/src/hive/core/game.js';
import { APART, HIDDEN, NONE, RADIUS, TOGETHER, clueValue, parse } from '../../web/src/hive/core/rules.js';

const [cmd, session, ...rest] = process.argv.slice(2);
if (!cmd || !session) {
  console.error('usage: play.mjs start|show|mark <session> ...');
  process.exit(2);
}

const encode = (x) => Buffer.from(JSON.stringify(x)).toString('base64');
const decode = (s) => JSON.parse(Buffer.from(s, 'base64').toString());
const load = () => decode(readFileSync(session, 'utf8'));
const save = (s) => writeFileSync(session, encode(s));

const NAMES = { hex: 'hexagons', oct: 'octagons and squares', blocks: 'blocks' };
const DIRS = { s: 'down', e: 'to the right', se: 'down and to the right', sw: 'down and to the left' };

if (cmd === 'start') {
  const [file, index] = rest;
  // a list as JSON, or encoded as the sessions are (a tester's levels, kept unread)
  const text = readFileSync(file, 'utf8').trim();
  const all = text.startsWith('[') || text.startsWith('{') ? JSON.parse(text) : decode(text);
  const list = Array.isArray(all) ? all : all.levels ?? [all];
  const lv = list[Number(index)];
  if (!lv) { console.error('no such level'); process.exit(2); }
  const { w, h, rows, marks, lines, patches, tiling, blocks } = lv;
  const level = { w, h, rows, marks, lines, ...(patches ? { patches } : {}), ...(tiling ? { tiling } : {}), ...(blocks ? { blocks } : {}) };
  save({ level, open: [...newPlay(parse(level)).open], mistakes: 0, moves: 0 });
  show();
} else if (cmd === 'show') {
  show();
} else if (cmd === 'mark') {
  const s = load();
  const board = parse(s.level);
  const play = { open: Uint8Array.from(s.open), mistakes: s.mistakes };
  for (let i = 0; i + 1 < rest.length; i += 2) {
    const c = Number(rest[i].replace('#', '')), what = rest[i + 1];
    if (!(c >= 0 && c < board.n) || play.open[c] || !['honey', 'empty'].includes(what)) {
      console.log(`#${rest[i]}: not a covered cell, or not honey/empty: skipped`);
      continue;
    }
    if (isWon(board, play)) break;
    s.moves++;
    const r = guess(board, play, c, what === 'honey');
    console.log(r === 'open' ? `#${c} is ${what}: right, it opens.` : `#${c} is NOT ${what}: a mistake (it stays covered).`);
  }
  s.open = [...play.open];
  s.mistakes = play.mistakes;
  save(s);
  show();
} else {
  console.error('unknown command ' + cmd);
  process.exit(2);
}

function show() {
  const s = load();
  const board = parse(s.level);
  const play = { open: Uint8Array.from(s.open), mistakes: s.mistakes };
  const tiling = s.level.tiling ?? 'hex';
  const covered = [];
  for (let c = 0; c < board.n; c++) if (!play.open[c]) covered.push(c);
  const state = (c) => (c < 0 ? 'gap' : !play.open[c] ? `#${c} covered` : board.honey[c] ? `#${c} honey` : `#${c} empty`);
  const out = [];
  out.push(`Hive level of ${NAMES[tiling]}: ${board.n} cells, ${covered.length} covered, honey still covered: ${honeyLeft(board, play)}, mistakes so far: ${play.mistakes}`);
  if (isWon(board, play)) out.push(`SOLVED in ${s.moves} moves with ${play.mistakes} mistakes.`);
  // the map: each position's cell number (a block shows its number on all its units)
  out.push('', `Map (${s.level.w} × ${s.level.h} positions; x across, y down${tiling === 'hex' ? '; every odd column sits half a cell lower than the even ones beside it' : tiling === 'oct' ? '; octagons where x and y are even, small squares where both are odd, squares touch only the four octagons diagonally around them' : '; a block covers several units, all shown with its number'}). Covered cells in [brackets], honey as H#, empty open cells as E#:`);
  const width = String(board.n).length + 3;
  for (let y = 0; y < s.level.h; y++) {
    let line = '';
    for (let x = 0; x < s.level.w; x++) {
      const c = board.idx[y * s.level.w + x];
      const cell = c < 0 ? '.' : !play.open[c] ? `[${c}]` : board.honey[c] ? `H${c}` : `E${c}`;
      line += cell.padStart(width);
    }
    out.push(line);
  }
  out.push('', 'Clues in sight:');
  for (let c = 0; c < board.n; c++) {
    if (!play.open[c]) continue;
    const mark = board.mark[c];
    if (board.honey[c]) {
      if (mark !== RADIUS) continue;
      const v = clueValue(board, { kind: 'cell', cell: c });
      out.push(`  honey #${c} shows ${v}: the honey among the cells within two steps of it: ${board.radius[c].map(state).join(', ')}`);
      continue;
    }
    if (mark === NONE) continue;
    const ring = board.rings[c].map(state).join(', ');
    if (mark === HIDDEN) { out.push(`  empty #${c} shows "?" (no number); around it, clockwise: ${ring}`); continue; }
    const v = clueValue(board, { kind: 'cell', cell: c });
    const kind = mark === TOGETHER ? ` as {${v}}: its honey neighbours are all next to each other (one run around it)` : mark === APART ? ` as -${v}-: its honey neighbours are NOT all in one run around it` : '';
    out.push(`  empty #${c} shows ${v}${kind}; around it, clockwise (gaps count as no honey): ${ring}`);
  }
  for (const line of board.lines) {
    const v = clueValue(board, { kind: 'line', line });
    const kind = line.mod === TOGETHER ? ` as {${v}}: that honey is one unbroken run along the line` : line.mod === APART ? ` as -${v}-: that honey is NOT one unbroken run` : '';
    const at = line.cells[0];
    out.push(`  line clue at #${at}, pointing ${DIRS[line.dir] ?? line.dir}, shows ${v}${kind}; the honey among, in order: ${line.cells.map(state).join(', ')}`);
  }
  for (const p of board.patches ?? []) {
    let k = 0;
    for (const c of p.cells) k += board.honey[c];
    out.push(`  patch (outlined group) shows ${k}: the honey among ${p.cells.map(state).join(', ')}`);
  }
  out.push('', `Covered: ${covered.map((c) => '#' + c).join(' ') || 'none'}`);
  console.log(out.join('\n'));
}
