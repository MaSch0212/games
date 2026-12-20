// Every mechanic against the others: small rooms where two mechanics meet, a move or two, and what the rules at the top
// of engine.js say must happen. (Conveyor belts against everything: belts.test.ts.) The last part plays random levels
// that mix all mechanics and checks, after every move, what must always hold.
import { describe, expect, test } from 'vitest';
import { doorOpen, inBeam, isWon, K, laserRefusal, litCells, parseLevel, pressedPlates, settle, stateKey, step } from './engine.js';

const DIR: Record<string, number> = { U: 0, D: 1, L: 2, R: 3, u: 4, d: 5, l: 6, r: 7 }; // lower case: a pull

// Plays the moves on the level (player and boxes as in its text; over: the same size, '@' moves the player and '$' / 'A'
// put boxes on a tile the text cannot show them on). Returns the room as text (@ player, $ A B boxes, _ filled hole,
// O crumbled floor; taken keys and magnets, opened locks are floor), whether the last move was refused and its event.
function play(rows: string[], moves: string, over: string[] = [], extra: Record<string, unknown> = {}) {
  const L = parseLevel(rows);
  let S: any = { ...L.start, ...extra };
  if (over.length) {
    const bp = [...S.bp], bc = [...S.bc];
    over.forEach((r, y) => [...r].forEach((ch, x) => {
      const c = y * L.w + x;
      if (ch === '@') S.p = c;
      if ('$AB'.includes(ch)) { bp.push(c); bc.push('$AB'.indexOf(ch)); }
    }));
    S = { ...S, bp, bc };
  }
  let ev: any = null, refused = false;
  for (const m of moves) {
    const r = step(L, S, DIR[m]);
    if (!r) { refused = true; break; }
    S = r.state; ev = r.ev;
  }
  const room = rows.map((row, y) => [...row].map((ch, x) => {
    const c = y * L.w + x, bi = S.bp.indexOf(c);
    if (c === S.p) return '@';
    if (bi >= 0) return '$AB'[S.bc[bi]];
    if (S.fl.includes(c)) return '_';
    if (ch === ':' && S.it.includes(c)) return 'O';
    if ('kmH'.includes(ch) && S.it.includes(c)) return ' ';
    if ('@$A*+'.includes(ch)) return ch === '*' || ch === '+' ? '.' : ' ';
    return ch;
  }).join(''));
  return { room, refused, ev, S, L };
}
// the row the action is in (the levels below keep their target in another row)
const row = (r: { room: string[] }, y = 1) => r.room[y];

describe('ice', () => {
  const B = '#$     .#'; // a spare box and target, out of the way
  test('a box slides into a one-way gate along it and stops there; against it, it stops before it', () => {
    expect(row(play(['#########', '#@$~~>  #', '#      .#', '#########'], 'R'))).toBe('# @~~$  #');
    expect(row(play(['#########', '#@$~~<  #', '#      .#', '#########'], 'R'))).toBe('# @~$<  #');
  });
  test('a box slides into a hole and fills it; the player stops before an open hole and slides onto a filled one', () => {
    expect(row(play(['#########', '#@$~~O  #', '#      .#', '#########'], 'R'))).toBe('# @~~_  #');
    expect(row(play(['#########', '#@~~O   #', B, '#########'], 'R'))).toBe('# ~@O   #');
    expect(row(play(['#########', '#@$~~O  #', '#      .#', '#########'], 'RR'))).toBe('#  ~~@  #');
  });
  test('a sliding box stops before a shut door and in an open one (a door is no ice)', () => {
    expect(row(play(['#########', '#@$~~X  #', '#x     .#', '#########'], 'R'))).toBe('# @~$X  #');
    const open = play(['#########', '#@$~~X  #', '#x     .#', '#########'], 'R', ['.........', '.........', '.$.......']);
    expect(row(open)).toBe('# @~~$  #');
  });
  test('a box sliding onto a plate stops and holds it; onto a latching switch it latches it', () => {
    const r = play(['#########', '#@$~~x X#', '#      .#', '#########'], 'R');
    expect(row(r)).toBe('# @~~$ X#');
    expect(doorOpen(r.L, pressedPlates(r.L, r.S), 16)).toBe(true);
    const l = play(['#########', '#@$~~f X#', '#      .#', '#########'], 'R');
    expect(l.S.it).toEqual([14]);
    expect(l.ev.latch).toBe(true);
  });
  test('the player slides onto a teleporter and is sent to its twin', () => {
    const r = play(['#########', '#@~~1   #', '#$   1 .#', '#########'], 'R');
    expect(r.ev.teleport).toBe(true);
    expect(row(r, 2)).toBe('#$   @ .#');
  });
  test('a box slides onto a box teleporter and jumps to its twin', () => {
    const r = play(['#########', '#@$~~4  #', '#    4 .#', '#########'], 'R');
    expect(r.ev.btele).toBe(true);
    expect(row(r, 2)).toBe('#    $ .#');
  });
  test('a box stops before a fence; the player slides onto it and stops', () => {
    expect(row(play(['#########', '#@$~~=  #', '#      .#', '#########'], 'R'))).toBe('# @~$=  #');
    expect(row(play(['#########', '#@~~=   #', B, '#########'], 'R'))).toBe('# ~~@   #');
  });
  test('the player stops before a beam; a box sliding into the beam blocks it', () => {
    // the beam runs down column 5
    expect(row(play(['#####D###', '#@~~~ ~ #', B, '#########'], 'R'))).toBe('# ~~@ ~ #');
    const r = play(['#####D###', '#@$~~ ~ #', '#      .#', '#########'], 'R');
    expect(row(r)).toBe('# @~~$~ #');
    expect(litCells(r.L, r.S)![23]).toBe(0);
  });
  test('a box sliding onto paint stops there and takes its colour', () => {
    const r = play(['#########', '#@$~~p  #', '#      a#', '#########'], 'R');
    expect(row(r)).toBe('# @~~A  #');
    expect(r.ev.paint).toBe(true);
  });
  test('the player slides onto a key and takes it; a box stops before a lying key', () => {
    const k = play(['#########', '#@~~k   #', B, '#########'], 'R');
    expect(row(k)).toBe('# ~~@   #');
    expect(k.ev.key).toBe(true);
    expect(row(play(['#########', '#@$~~k  #', '#      .#', '#########'], 'R'))).toBe('# @~$k  #');
  });
  test('without a key the player stops before a lock; with one it slides in and opens it', () => {
    expect(row(play(['#########', '#@~~H   #', B, '#########'], 'R'))).toBe('# ~@H   #');
    const r = play(['#########', '#@k~~H  #', B, '#########'], 'RR');
    expect(row(r)).toBe('#  ~~@  #');
    expect(r.ev.lock).toBe(true);
  });
  test('stepping from crumbling floor onto ice crumbles it behind the sliding player', () => {
    expect(row(play(['#########', '#@:~~   #', B, '#########'], 'RR'))).toBe('# O~~@  #');
  });
  test('a box slides onto a sticky target and is stuck there', () => {
    const r = play(['#########', '#@$~~_  #', B, '#########'], 'RRR');
    expect(r.refused).toBe(true);
    expect(row(r)).toBe('#  ~@$  #');
  });
});

describe('pulls (magnet)', () => {
  // the player has picked up the magnet already (it shows as floor)
  const taken = (rows: string[]) => ({ it: [rows.join('').indexOf('m')] });
  test('a pulled box does not slide on ice, the player does', () => {
    const rows = ['##########', '#m ~$@~~ #', '#       .#', '##########'];
    expect(row(play(rows, 'r', [], taken(rows)))).toBe('#  ~ $~~@#');
  });
  test('a pulled box falls into the crumbling floor the player walks off', () => {
    const rows = ['#########', '#m $:   #', '#$     .#', '#########'];
    expect(row(play(rows, 'r', ['.........', '....@....'], taken(rows)))).toBe('#   _@  #');
  });
  test('the player on a fence cannot pull a box onto it', () => {
    const rows = ['#########', '#m $=   #', '#      .#', '#########'];
    expect(play(rows, 'r', ['.........', '....@....'], taken(rows)).refused).toBe(true);
  });
  test('a box on a sticky target cannot be pulled', () => {
    const rows = ['#########', '#m _    #', '#$     .#', '#########'];
    expect(play(rows, 'r', ['.........', '...$@....'], taken(rows)).refused).toBe(true);
  });
  test('a pulled box takes paint and latches a switch on the cell the player left', () => {
    const rows = ['#########', '#m $p   #', '#      a#', '#########'];
    expect(row(play(rows, 'r', ['.........', '....@....'], taken(rows)))).toBe('#   A@  #');
    const rows2 = ['#########', '#m $f X #', '#      .#', '#########'];
    expect(play(rows2, 'r', ['.........', '....@....'], taken(rows2)).S.it).toEqual([10, 13]);
  });
  test('a pulled box does not jump through a box teleporter', () => {
    const rows = ['#########', '#m $4   #', '#   4  .#', '#########'];
    const r = play(rows, 'r', ['.........', '....@....'], taken(rows));
    expect(row(r)).toBe('#   $@  #');
    expect(r.ev.btele).toBe(false);
  });
  test('a pulled box that falls into a hole stops shielding the player from a beam: refused', () => {
    // the beam runs right along row 1 from the emitter and stops at the box
    const rows = ['##########', 'R  $:   m#', '#$      .#', '##########'];
    expect(play(rows, 'r', ['..........', '....@.....'], taken(rows)).refused).toBe(true);
    const rows2 = ['##########', 'R  $    m#', '#$      .#', '##########'];
    expect(play(rows2, 'r', ['..........', '....@.....'], taken(rows2)).refused).toBe(false);
  });
  test('one magnet, one pull', () => {
    const rows = ['##########', '#m $     #', '#       .#', '##########'];
    const r = play(rows, 'rr', ['..........', '....@.....'], taken(rows));
    expect(r.refused).toBe(true);
    expect(row(r)).toBe('#   $@   #');
  });
});

describe('doors, plates and latching switches', () => {
  test('doors count as they were before the move: the player may step off a plate into its door', () => {
    expect(play(['#########', '# @X    #', '#$     .#', '#########'], 'R').refused).toBe(true); // no plate held
    const r = play(['#########', '# xX    #', '#$     .#', '#########'], 'RR', ['.........', '..@......']);
    expect(row(r)).toBe('# xX@   #'); // into the door (it shuts behind the player) and out again
  });
  test('an inverted door shuts while the player stands on its plate', () => {
    const rows = ['#########', '# xI    #', '#$     .#', '#########'];
    expect(play(rows, 'R', ['.........', '..@......']).refused).toBe(true);
    expect(play(rows, 'RR', ['.........', '.@.......']).refused).toBe(true);
    expect(play(rows, 'R', ['.........', '...@.....']).refused).toBe(false);
  });
  test('an every-plate door needs all its plates', () => {
    const rows = ['#########', '#x x E  #', '#      .#', '#########'];
    expect(play(rows, 'R', ['.........', '.$..@....']).refused).toBe(true);
    expect(play(rows, 'R', ['.........', '.$.$@....']).refused).toBe(false);
  });
  test('a latched switch keeps its door open after the box has left it', () => {
    const r = play(['#########', '#  f   X#', '#      .#', '#########'], 'RR', ['.........', '.@$......']);
    expect(row(r)).toBe('#  @$  X#');
    expect(doorOpen(r.L, pressedPlates(r.L, r.S), 16)).toBe(true);
  });
  test('a box in a door that shut cannot be pushed (the player cannot step into the door)', () => {
    expect(play(['#########', '#x X    #', '#      .#', '#########'], 'R', ['.........', '..@$.....']).refused).toBe(true);
  });
  test('a shut door stops a beam, an open one lets it through', () => {
    const L = parseLevel(['#########', 'R  X    #', '#x@    .#', '#$#######']);
    const lit = (S: any) => [...litCells(L, S)!].flatMap((v, i) => (v ? [i] : []));
    expect(lit({ p: 20, bp: [], it: [] })).toEqual([10, 11]);
    expect(lit({ p: 19, bp: [], it: [] })).toEqual([10, 11, 12, 13, 14, 15, 16]); // the player holds the plate
    expect(lit({ p: 20, bp: [19], it: [] })).toEqual([10, 11, 12, 13, 14, 15, 16]); // a box does
  });
  test('a box pushed onto a plate opens a door that lets the beam onto the player: refused', () => {
    // the beam runs down column 3 and stops at the shut door
    expect(play(['###D###', '#  X  #', '# @$x #', '#    .#', '#######'], 'R').refused).toBe(true);
    expect(play(['###D###', '#  X x#', '# @$  #', '#    .#', '#######'], 'R').refused).toBe(false);
  });
  test('the player stepping onto a plate counts for the beams: a door it opens can light that plate, one it shuts can shade it', () => {
    // the beam runs right along row 1 through the door; the player steps up onto the plate
    const rows = (door: string) => ['########', `R ${door} x  #`, '#$  @ .#', '########'];
    expect(play(rows('X'), 'U').refused).toBe(true); // the door opens: the beam reaches the plate
    expect(row(play(rows('I'), 'U'))).toBe('R I @  #'); // the inverted door shuts: the plate goes dark
    expect(play(rows('I'), 'UR').refused).toBe(true); // stepping off it opens the door again: the next cell is lit
  });
  test('a move refused because of a beam says where the beam would hit; other refusals say nothing', () => {
    const L = parseLevel(['#########', '###D####', '#  X   ##', '# @$x . #', '#       #', '#########']);
    expect(laserRefusal(L, L.start, 3)).toEqual({ cell: 30, bp: [31], it: [] }); // the box opens the door: lit at 30
    expect(laserRefusal(L, L.start, 2)).toBe(null); // possible
    const W = parseLevel(['#####D###', '#@#     #', '#$     .#', '#########']);
    expect(laserRefusal(W, W.start, 3)).toBe(null); // a wall
  });
  test('a door that shuts on a box holds it: it cannot be pushed or pulled out until the door opens', () => {
    // the box stands in the door; with nothing on the plate the door is shut (and holds the box up)
    const rows = ['#########', '#m X    #', '#x     .#', '#########'], taken = { it: [10] };
    expect(play(rows, 'r', ['.........', '...$@....'], taken).refused).toBe(true);
    expect(play(rows, 'R', ['.........', '..@$.....']).refused).toBe(true);
    expect(play(rows, 'r', ['.........', '...$@....', '.$.......'], taken).refused).toBe(false); // a box holds the plate: open
  });
});

describe('teleporters', () => {
  test('a box on the twin, or a beam over it, keeps the player on the pad', () => {
    const rows = ['#########', '#@1     #', '#    1 .#', '#########'];
    expect(play(rows, 'R').ev.teleport).toBe(true);
    expect(play(rows, 'R', ['.........', '.........', '.....$...']).ev.teleport).toBe(false);
    const lit = play(['#####D###', '#@1     #', '#    1 .#', '#$#######'], 'R');
    expect(lit.ev.teleport).toBe(false);
    expect(row(lit)).toBe('# @     #');
  });
  test('boxes ignore player teleporters; the player walks over box teleporters', () => {
    const b = play(['#########', '#@$1    #', '#    1 .#', '#########'], 'R');
    expect(row(b)).toBe('# @$    #');
    expect(b.ev.teleport).toBe(false);
    expect(row(play(['#########', '#@4     #', '#$   4 .#', '#########'], 'R'))).toBe('# @     #');
  });
});

describe('box teleporters', () => {
  test('the twin taken by a box, or by the player with this push, keeps the box on the pad', () => {
    const rows = ['#########', '#@ 4    #', '#   4  .#', '#########'];
    expect(row(play(rows, 'R', ['.........', '..$......']), 2)).toBe('#   $  .#');
    expect(row(play(rows, 'R', ['.........', '..$......', '....$....']))).toBe('# @$    #');
    // the box stands on one pad and is pushed onto the other: its twin is where the player steps
    expect(row(play(['#########', '#  44   #', '#      .#', '#########'], 'R', ['.........', '..@$.....']))).toBe('#  @$   #');
  });
  test('a box that jumps away from shielding the player is refused', () => {
    // the beam runs right along row 1 and stops at the box; pushed left onto the pad, the box would jump away
    const rows = ['##########', 'R 4$@    #', '#    4  .#', '##########'];
    expect(play(rows, 'L').refused).toBe(true);
    const r = play(rows, 'L', ['..........', '..........', '.....$....']); // the twin is taken: the box stays and shields
    expect(r.refused).toBe(false);
    expect(row(r)).toBe('R $@     #');
  });
  test('a box deflected onto a pad jumps', () => {
    const r = play(['#########', '#@$\\    #', '#  4    #', '#     4.#', '#########'], 'R');
    expect(r.ev.deflect).toBe(true);
    expect(r.ev.btele).toBe(true);
    expect(row(r, 3)).toBe('#     $.#');
  });
});

describe('lasers', () => {
  test('a box falling into a hole stops shielding: the move is refused', () => {
    // the beam runs down column 3 and stops at the box
    expect(play(['###D#####', '#  O    #', '#  $    #', '#  @   .#', '#########'], 'U').refused).toBe(true);
    expect(play(['###D#####', '#       #', '#  $    #', '#  @   .#', '#########'], 'U').refused).toBe(false);
  });
  test('beams cross keys, locks, fences and crumbling floor', () => {
    const L = parseLevel(['#########', 'Rk H=:  #', '#@$    .#', '#########']);
    expect([...litCells(L, L.start)!.slice(10, 17)]).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  test('a deflector turns a beam; a box on the deflector stops it', () => {
    const L = parseLevel(['#######', '#  .  #', 'R  /  #', '#$ @  #', '#######']);
    const lit = (bp: number[]) => [...litCells(L, { p: -1, bp, it: [] })!].flatMap((v, i) => (v ? [i] : []));
    expect(lit([])).toEqual([10, 15, 16, 17]);
    expect(lit([17])).toEqual([15, 16]);
    expect(play(['#######', '#  .  #', 'R  /  #', '#$ @  #', '#######'], 'U').refused).toBe(true);
    expect(play(['#######', '#  .  #', 'R  /  #', '#$ @  #', '#######'], 'R').refused).toBe(false);
  });
});

describe('keys and locks', () => {
  test('boxes cannot enter a lying key, a lying magnet or a closed lock; taken and opened they are floor', () => {
    expect(play(['#########', '#@$k    #', '#      .#', '#########'], 'R').refused).toBe(true);
    expect(play(['#########', '#@$m    #', '#      .#', '#########'], 'R').refused).toBe(true);
    expect(play(['#########', '#@$H    #', '#      .#', '#########'], 'R').refused).toBe(true);
    expect(row(play(['#########', '#@$k    #', '#      .#', '#########'], 'R', [], { it: [12] }))).toBe('# @$    #');
  });
  test('one key opens one lock', () => {
    const r = play(['#########', '#@kHH   #', '#$     .#', '#########'], 'RRR');
    expect(r.refused).toBe(true);
    expect(row(r)).toBe('#  @H   #');
  });
});

describe('crumbling floor', () => {
  test('pushing from crumbling floor crumbles it; a box pushed there later fills it', () => {
    expect(row(play(['#########', '# :$    #', '#      .#', '#########'], 'RR', ['.........', '..@......']))).toBe('# O @$  #');
  });
  test('a box standing on crumbling floor keeps it whole', () => {
    const r = play(['#########', '#@$:    #', '#      .#', '#########'], 'RR');
    expect(row(r)).toBe('#  @$   #');
    expect(r.S.it).toEqual([]);
  });
  test('stepping from crumbling floor onto a teleporter crumbles it', () => {
    const r = play(['#########', '#@:1    #', '#$   1 .#', '#########'], 'RR');
    expect(row(r)).toBe('# O1    #');
    expect(r.ev.teleport).toBe(true);
  });
});

describe('deflectors', () => {
  const rows = (under: string) => ['#########', '#@$\\    #', under, '#      a#', '#########'];
  test('a deflected box falls into a hole, takes paint, latches a switch', () => {
    expect(row(play(rows('#  O    #'), 'R'), 2)).toBe('#  _    #');
    expect(row(play(rows('#  p    #'), 'R'), 2)).toBe('#  A    #');
    expect(play(rows('#  f    #'), 'R').S.it).toEqual([21]);
  });
  test('a deflected box stops on the deflector when a one-way gate points against it', () => {
    expect(row(play(rows('#  ^    #'), 'R'))).toBe('# @$    #');
  });
});

describe('colours and exits', () => {
  const won = (rows: string[], moves: string) => { const r = play(rows, moves); return isWon(r.L, r.S); };
  test('a box only counts on a target of its colour; paint makes it count', () => {
    expect(won(['#######', '#@Ab  #', '#######'], 'R')).toBe(false);
    expect(won(['#######', '#@Aa  #', '#######'], 'R')).toBe(true);
    expect(won(['#######', '#@$pa #', '#######'], 'RR')).toBe(true);
  });
  test('with an exit the player must end on it; boxes may cross it', () => {
    const rows = ['#######', '#%@$. #', '#######'];
    expect(won(rows, 'R')).toBe(false);
    expect(won(rows, 'RLL')).toBe(true);
    expect(row(play(['#######', '#@$%.%#', '#######'], 'RR'))).toBe('#  @$%#');
  });
});

// random rooms with every mechanic, random moves (pulls too); after each move what must always hold
describe('random play', () => {
  let seed = 7;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  function randomLevel() {
    const w = ri(5, 9), h = ri(5, 8);
    const g: string[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ' ')));
    const put = (ch: string) => { for (let t = 0; t < 200; t++) { const x = ri(1, w - 2), y = ri(1, h - 2); if (g[y][x] === ' ') { g[y][x] = ch; return; } } };
    const P = 0.55;
    for (let i = ri(0, 3); i > 0; i--) put('#');
    for (let i = ri(1, 4); i > 0; i--) { const col = rnd() < 0.3 ? ri(1, 2) : 0; put('$ABC'[col]); put(rnd() < 0.2 ? '_' : '.abc'[col]); }
    const some = (chars: string, a: number, b: number) => { if (rnd() < P) for (let i = ri(a, b); i > 0; i--) put(chars[ri(0, chars.length - 1)]); };
    some('~', 1, 4); some('^v<>', 1, 3); some('O', 1, 2); some(':', 1, 4); some('pq', 1, 2); some('nswe', 1, 6);
    some('m', 1, 3); some('/\\', 1, 3); some('=', 1, 4); some('k', 1, 2); some('H', 1, 2);
    if (rnd() < P) { put('x'); put('XIE'[ri(0, 2)]); }
    if (rnd() < P) { put('g'); put('YJF'[ri(0, 2)]); }
    if (rnd() < P) { put('1'); put('1'); }
    if (rnd() < P) { put('4'); put('4'); }
    if (rnd() < 0.2) put('%');
    if (rnd() < P) {
      const side = ri(0, 3), x = side < 2 ? ri(1, w - 2) : side === 2 ? 0 : w - 1, y = side >= 2 ? ri(1, h - 2) : side === 0 ? 0 : h - 1;
      g[y][x] = 'DULR'[side];
    }
    put('@');
    return g.map((r) => r.join(''));
  }

  test('after every move: nothing overlaps, stands where it cannot, or could still be carried on', () => {
    const problems: string[] = [];
    let played = 0;
    for (let li = 0; li < 600 && problems.length < 5; li++) {
      const rows = randomLevel(), L = parseLevel(rows);
      if (L.errors.some((e: string) => !e.includes('targets') && !e.includes('colour'))) continue;
      const { kind } = L;
      let S: any = L.start;
      for (let m = 0; m < 120; m++) {
        const di = rnd() < 0.2 ? ri(4, 7) : ri(0, 3);
        const r = step(L, S, di);
        if (!r) continue;
        played++;
        const T: any = r.state, ev: any = r.ev, has = (c: number) => T.it.includes(c), filled = (c: number) => T.fl.includes(c);
        const bad = (what: string) => problems.push(`${what}\n${rows.join('\n')}\nstate ${JSON.stringify(S)} move ${di}`);
        if (stateKey(step(L, S, di)!.state) !== stateKey(T)) bad('the same move gave another result');
        if (new Set(T.bp).size !== T.bp.length) bad('two boxes on one cell');
        for (let i = 0; i < T.bp.length; i++) {
          const b = T.bp[i], k = kind[b];
          if (b === T.p) bad('the player on a box');
          if (k === K.WALL || k === K.FENCE) bad('a box in a wall or on a fence');
          if ((k === K.KEY || k === K.MAGNET || k === K.LOCK || k === K.LATCH) && !has(b)) bad('a box on a lying key or magnet, in a closed lock or on an unlatched switch');
          if ((k === K.HOLE || (k === K.CRUMB && has(b))) && !filled(b)) bad('a box over an open hole');
          if (L.paint[b] && T.bc[i] !== L.paint[b]) bad('a box on paint without its colour');
        }
        const p = T.p, k = kind[p];
        if (k === K.WALL || ((k === K.HOLE || (k === K.CRUMB && has(p))) && !filled(p))) bad('the player in a wall or over a hole');
        if ((k === K.KEY || k === K.MAGNET || k === K.LOCK || k === K.LATCH) && !has(p)) bad('the player on a key or magnet not taken, a lock not opened, a switch not latched');
        if (inBeam(L, T, p)) bad('the player in a beam');
        const again = settle(L, T);
        if (!again || stateKey(again) !== stateKey(T)) bad('a belt could still carry something on');
        for (const b of S.bp) if (L.sticky[b] && !T.bp.includes(b)) bad('a box left a sticky target');
        if (S.bp.length - T.bp.length !== T.fl.length - S.fl.length) bad('a box vanished without filling a hole');
        if (S.it.some((c: number) => !has(c))) bad('a taken key, opened lock, latch or crumbled cell was undone');
        if (!ev.paint && S.bp.length === T.bp.length && [...S.bc].sort().join() !== [...T.bc].sort().join()) bad('a box changed colour without paint');
        if ((T.pu ?? 0) !== (S.pu ?? 0) + (di >= 4 ? 1 : 0)) bad('pulls miscounted');
        S = T;
      }
    }
    expect(problems).toEqual([]);
    expect(played).toBeGreaterThan(8000);
  });
});
