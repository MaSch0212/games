// Conveyor belts against every other mechanic. Each case starts from a position set up by hand (a box already resting
// on a belt, the player where it matters), plays a move or two and looks at the room. The last part checks that the
// fast solver agrees with the move-by-move reference solver on small levels that mix belts with each mechanic.
import { describe, expect, test } from 'vitest';
import { isWon, parseLevel, step } from './engine.js';
import { search } from './solver.js';
import { measure } from './analyze.js';
import { refSearch } from '../../../../tools/test/ref-solver.mjs';

const DIR: Record<string, number> = { U: 0, D: 1, L: 2, R: 3, u: 4, d: 5, l: 6, r: 7 }; // lower case: a pull

// tiles: the level without player and boxes. over: the same size, '@' the player, '$' a box, 'A' a coloured box.
// Plays the moves; returns the room as text (@ player, $ A boxes, _ filled hole, O crumbled floor, taken keys, opened
// locks and magnets are floor), whether the last move was refused, and the last move's event.
function run(tiles: string[], over: string[], moves: string, extra: Record<string, unknown> = {}) {
  const L = parseLevel(tiles); // (it has no player or boxes: the position is set up from `over`)
  let p = -1;
  const bp: number[] = [], bc: number[] = [];
  over.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '@') p = y * L.w + x;
    if (ch === '$' || ch === 'A') { bp.push(y * L.w + x); bc.push(ch === 'A' ? 1 : 0); }
  }));
  let S: any = { p, bp, bc, fl: [], it: [], ...extra }, ev: any = null, refused = false;
  for (const m of moves) {
    const r = step(L, S, DIR[m]);
    if (!r) { refused = true; break; }
    S = r.state; ev = r.ev;
  }
  const room = tiles.map((row, y) => [...row].map((ch, x) => {
    const c = y * L.w + x, bi = S.bp.indexOf(c);
    if (c === S.p) return '@';
    if (bi >= 0) return '$A'[S.bc[bi]];
    if (S.fl.includes(c)) return '_';
    if (S.it.includes(c) && ch === ':') return 'O';
    if (S.it.includes(c) && 'kmH'.includes(ch)) return ' ';
    return ch;
  }).join(''));
  return { room, refused, ev, S, L };
}

describe('belts keep running', () => {
  test('a box waiting behind another rides on once that box is pushed away and the player steps aside', () => {
    const tiles = ['#########', '#       #', '#  ee   #', '#       #', '#########'];
    // the box on the right blocks the one on the belt; pushed down, the player now stands in the way
    let r = run(tiles, ['.........', '.....@...', '....$$...', '.........', '.........'], 'D');
    expect(r.room[2]).toBe('#  e$@  #');
    expect(r.room[3]).toBe('#    $  #');
    // stepping aside lets the belt carry the box on
    r = run(tiles, ['.........', '.....@...', '....$$...', '.........', '.........'], 'DR');
    expect(r.room[2]).toBe('#  ee$@ #');
    expect(r.ev.belt).toBe(true);
    expect(r.ev.carried).toEqual([{ from: 22, to: 23, path: [22, 23], color: 0, was: 0, consumed: false, jump: -1 }]);
  });

  test('boxes in a row on a belt ride on one after another', () => {
    const r = run(['##########', '#        #', '#eeee    #', '#        #', '##########'],
      ['..........', '..........', '.$$$@.....', '..........', '..........'], 'U');
    expect(r.room[2]).toBe('#ee$$$   #');
  });

  test('a door opening lets a waiting box through; a door shut by the player holds it', () => {
    const tiles = ['#########', '#   x   #', '#  eX   #', '#       #', '#########'];
    const r = run(tiles, ['.........', '.....@...', '...$.....', '.........', '.........'], 'L');
    expect(r.room[2]).toBe('#  e$   #'); // it stops on the door, which is not a belt
    expect(r.ev.door).toBe(true);
    const inv = ['#########', '#   x   #', '#  eI   #', '#       #', '#########'];
    // the player holds the plate: the inverted door stays shut and the box waits; the player steps off and it goes
    expect(run(inv, ['.........', '....@....', '...$.....', '.........', '.........'], '').room[2]).toBe('#  $I   #');
    expect(run(inv, ['.........', '....@....', '...$.....', '.........', '.........'], 'R').room[2]).toBe('#  e$   #');
  });

  test('all-plate doors need every plate', () => {
    const tiles = ['#########', '#  xx   #', '#  eE   #', '#       #', '#########'];
    expect(run(tiles, ['.........', '....@....', '...$.....', '.........', '.........'], 'R').room[2]).toBe('#  $E   #');
  });

  test('the player stepping off crumbling floor in front of a box drops it into the new hole', () => {
    const r = run(['#######', '#     #', '# e:  #', '#     #', '#######'], ['.......', '.......', '..$@...', '.......', '.......'], 'R');
    expect(r.room[2]).toBe('# e_@ #');
    expect(r.ev.crumble).toBe(true);
  });

  test('a box carried into a hole fills it', () => {
    const r = run(['########', '#      #', '# eO   #', '#      #', '########'], ['........', '........', '..$.....', '...@....', '........'], 'R');
    expect(r.room[2]).toBe('# e_   #');
  });
});

describe('what a belt carries a box onto', () => {
  const tiles = (t: string) => ['########', '#      #', `#e${t}#`, '#      #', '########'];
  const start = ['........', '........', '.$@.....', '........', '........'];
  test('ice: it slides on', () => {
    const r = run(tiles('~~~  '), start, 'U');
    expect(r.room[2]).toBe('#e~~~$ #');
    expect(r.ev.slide).toBe(true);
  });
  test('a box teleporter: it jumps to the twin, unless a box stands there', () => {
    expect(run(tiles('4   4'), start, 'U').room[2]).toBe('#e4   $#');
    const r = run(tiles('4  4 '), ['........', '........', '.$@..$..', '........', '........'], 'U');
    expect(r.room[2]).toBe('#e$  $ #');
    expect(r.ev.btele).toBe(false);
  });
  test('a deflector turns it', () => {
    const r = run(['########', '#      #', '#e\\    #', '#      #', '#      #', '########'], ['........', '........', '.$@.....', '........', '........', '........'], 'U');
    expect(r.room[3]).toBe('# $    #');
    expect(r.ev.deflect).toBe(true);
  });
  test('paint colours it, a sticky target keeps it, a latch latches', () => {
    expect(run(tiles('p    '), start, 'U').room[2]).toBe('#eA    #');
    const s = run(tiles('_    '), start, 'U');
    expect(s.ev.sticky).toBe(true);
    expect(step(s.L, s.S, DIR.D)).toBeNull(); // stuck there for good
    const l = run(['#########', '#       #', '#ef   X #', '#       #', '#########'], ['.........', '.........', '.$@......', '.........', '.........'], 'U');
    expect(l.ev.latch).toBe(true);
    expect(l.S.it).toEqual([20]);
  });
  test('a one-way gate the right way round, but never a fence or a gate the wrong way', () => {
    expect(run(tiles('>    '), ['........', '........', '.$...@..', '........', '........'], 'L').room[2]).toBe('#e$ @  #');
    expect(run(tiles('<    '), ['........', '.@......', '.$......', '........', '........'], 'R').room[2]).toBe('#$<    #');
    expect(run(tiles('=    '), ['........', '.@......', '.$......', '........', '........'], 'R').room[2]).toBe('#$=    #');
  });
  test('a key, a magnet or a closed lock stops it until the player has taken or opened it', () => {
    const t = ['#######', '#  k  #', '# eH  #', '#     #', '#######'];
    expect(run(t, ['.......', '..@....', '..$....', '.......', '.......'], 'R').room[2]).toBe('# $H  #');
    const r = run(t, ['.......', '..@....', '..$....', '.......', '.......'], 'RDU'); // take the key, open the lock, step off
    expect(r.room[2]).toBe('# e$  #');
    expect(run(['#######', '#     #', '# em  #', '#     #', '#######'], ['.......', '...@...', '..$....', '.......', '.......'], 'DU').room[2]).toBe('# e$  #');
  });
  test('a player teleporter does nothing to it', () => {
    expect(run(tiles('1  1 '), start, 'D').room[2]).toBe('#e$  1 #');
  });
});

describe('the player and belts', () => {
  const curve = ['######', '#    #', '# e  #', '# n  #', '#    #', '######'];
  const onCurve = ['......', '......', '..@$..', '......', '......', '......'];
  test('on a curve the player can step off to both outer sides, but not back round the curve', () => {
    expect(run(curve, onCurve, 'U').refused).toBe(false);
    expect(run(curve, onCurve, 'L').refused).toBe(false);
    expect(run(curve, onCurve, 'D').refused).toBe(true);
    const L = parseLevel(curve.map((r, y) => (y === 4 ? '#  @ #' : r)));
    expect(L.beltBack[2 * 6 + 2]).toBe(1); // down, where the belt comes from
    expect(L.beltFrom[2 * 6 + 2]).toBe(0);
  });
  test('on a straight belt, and on one that starts there, not back against it', () => {
    expect(run(['######', '#    #', '# ee #', '#    #', '######'], ['......', '......', '..@$..', '......', '......'], 'L').refused).toBe(true);
    expect(run(['######', '#    #', '# e  #', '#    #', '######'], ['......', '......', '..@$..', '......', '......'], 'L').refused).toBe(true);
  });
  test('a box cannot be pushed onto a curve against the way it leaves, but can from its outer sides', () => {
    const deep = ['######', '#    #', '#    #', '# e  #', '# n  #', '#    #', '######'];
    expect(run(deep, ['......', '..@...', '..$...', '......', '......', '......', '......'], 'D').room[3]).toBe('# e$ #');
    expect(run(['######', '#    #', '# e  #', '# n  #', '#    #', '######'], ['......', '......', '...$@.', '......', '......', '......'], 'L').refused).toBe(true);
  });
  test('the belt carries the waiting player on once the box in the way moves', () => {
    // the player waits on the belt behind a box; pulling... here pushing the box along carries the player on too
    const r = run(['########', '#      #', '#eee   #', '#      #', '########'], ['........', '........', '.@$.....', '........', '........'], 'R');
    expect(r.room[2]).toBe('#ee@$  #');
  });
  test('a magnet pull that frees a box on a belt sets it going', () => {
    const r = run(['########', '#      #', '#e   m #', '#      #', '########'], ['........', '........', '.$$@....', '........', '........'], 'r', { it: [21] });
    expect(r.room[2]).toBe('#e$$@  #');
    expect(r.ev.pull).toBe(true);
  });
  test('the belts may not carry a shield out of a beam: that move is refused', () => {
    const t = ['#######', '# X   #', 'R n x #', '#     #', '#######'];
    expect(run(t, ['.......', '.......', '..$..@.', '.......', '.......'], 'L').refused).toBe(true);
  });
  test('a player stopped by a door that opens once the move is over rides on through it', () => {
    // on the plate the inverted door is shut: the ride stops in front of it; off the plate it opens, and the belt
    // carries the player on (onto the door, which is not a belt)
    const r = run(['########', '#xeeI  #', '########'], ['........', '.@......', '........'], 'R');
    expect(r.room[1]).toBe('#xee@  #');
    expect(r.ev.carried).toHaveLength(1);
    expect(r.ev.carried[0]).toMatchObject({ player: true, from: 11, to: 12, path: [11, 12] });
  });
});

// Small solvable and unsolvable levels with belts and each other mechanic: the fast solver must find the same number of
// moves as the reference solver, which only uses engine.step().
describe('the fast solver agrees with the reference on belts', () => {
  const levels: string[][] = [
    ['#########', '#  @    #', '# $ee$  #', '#      .#', '#.      #', '#########'],
    ['########', '#  x   #', '#@$eX .#', '#      #', '########'],
    ['########', '#  x   #', '#@$eI .#', '#      #', '########'],
    ['#########', '#@$eeO  #', '# $   . #', '#########'],
    ['#########', '#  @    #', '#$ e:  .#', '#       #', '#########'],
    ['##########', '#@$ ee4  #', '#      4.#', '##########'],
    ['#########', '#@$ e~~ .#', '#        #', '#########'],
    ['########', '#@$ e\\ #', '#      #', '#    . #', '########'],
    ['#######', '# k   #', '#@$eH.#', '#     #', '#######'],
    ['########', '#  m   #', '#@$e$ .#', '# .    #', '########'],
    ['########', '#@ $ep #', '#     a#', '########'],
    ['#########', '#  @    #', 'R $ n   #', '#    .  #', '#########'],
    ['########', '#  @ f #', '#$ ee X.#', '#      #', '########'],
    ['#######', '#@$es #', '# . s #', '#   w #', '#######'],
    ['#########', '#  @   %#', '# $ee . #', '#########'],
  ];
  for (const rows of levels) {
    test(rows.join(' / '), () => {
      const L = parseLevel(rows);
      expect((L.errors as string[]).filter((e) => !e.includes('targets'))).toEqual([]);
      if (!L.targets.length) return;
      const ref = refSearch(L, L.start, { maxStates: 200000 });
      const r = search(L, L.start, { mode: 'moves', maxStates: 500000 });
      expect(r.solvable).toBe(ref.solvable);
      if (!('path' in r) || !('moves' in ref)) return;
      expect(r.moves).toBe(ref.moves);
      let S = L.start;
      for (const d of r.path) S = step(L, S, d)!.state;
      expect(isWon(L, S)).toBe(true);
    });
  }
});

test('the classifier finishes where stepping on a plate sets a belt going but leads back to the same position', () => {
  // (it used to follow that free step round and round)
  const m = measure(parseLevel(['########', '#Jw_ yX#', '#ey$nO%#', '#*% @:f#', '########']), { maxStates: 400000 });
  expect(m).toMatchObject({ pushes: 1, sessions: 1, exact: true });
});
