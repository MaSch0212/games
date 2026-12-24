// Where every sound is used, in plain words, for the development page /dev/sounds (SoundsPage.tsx). A new sound, or a
// sound used in another game, gets its line here; sounds-used.test.ts compares this list with the code.
import type { Jingle, Sfx, Track } from '../audio';

export type Area = 'Menus' | 'Crates' | 'Bubbles' | 'Hive';
/** rate, gain: as the code plays it there (left out: as it is). */
export type Use = { in: Area; when: string; rate?: number; gain?: number };
export type SoundInfo = { group: 'Interface' | 'Levels' | 'Crates' | 'Bubbles' | 'Hive' | 'Win screen'; what: string; uses: Use[] };

const use = (area: Area) => (when: string, rate?: number, gain?: number): Use => ({ in: area, when, rate, gain });
const menus = use('Menus'), crates = use('Crates'), bubbles = use('Bubbles'), hive = use('Hive');

export const SOUNDS_USED: Record<Sfx, SoundInfo> = {
  tap: { group: 'Interface', what: 'A button pressed', uses: [menus('Any button without a sound of its own'), menus('Editors: undo, redo and save by key'), menus('What\'s new: the next or previous page by key or swipe')] },
  choose: { group: 'Interface', what: 'One of several chosen', uses: [menus('Tabs, options, filters of a level list, the season\'s cards, chart or table'), crates('Rating a level with stars'), hive('The honey / empty switch', 1.122)] },
  on: { group: 'Interface', what: 'Switched on', uses: [menus('Switches, ticks and buttons that stay down'), menus('Turning a sound channel on; playing a solution'), hive('A hint shown; the clock running again')] },
  off: { group: 'Interface', what: 'Switched off', uses: [menus('Switches, ticks and buttons that stay down'), menus('Muting the music; pausing a solution'), hive('A hint, all hints or the tip hidden; the clock paused')] },
  open: { group: 'Interface', what: 'Something opens', uses: [menus('Links, dialogs, menus, drawers, folded lists'), crates('A door opens', undefined, 0.7)] },
  close: { group: 'Interface', what: 'Something closes', uses: [menus('Back, closing a dialog, menu, drawer or message'), crates('A door shuts', undefined, 0.7)] },
  slide: { group: 'Interface', what: 'A slider moved', uses: [menus('The volume of the effects')] },
  found: { group: 'Interface', what: 'Something earned', uses: [menus('An achievement or an outfit pops up')] },

  undo: { group: 'Levels', what: 'A step back', uses: [crates('Undo'), bubbles('Undo')] },
  restart: { group: 'Levels', what: 'Everything back', uses: [crates('Restart'), bubbles('Restart, also in Rush and Zen'), hive('Restart')] },
  fall: { group: 'Crates', what: 'A box drops into a hole', uses: [crates('A box falls into a hole')] },
  tip: { group: 'Levels', what: 'An idea', uses: [crates('A tip shown'), hive('A tip shown'), hive('A tip charged', 1.335)] },
  stuck: { group: 'Levels', what: 'It cannot be won any more', uses: [crates('No solution from here'), bubbles('No win from here')] },

  step: { group: 'Crates', what: 'A step', uses: [crates('Every move without a box')] },
  push: { group: 'Crates', what: 'A box moves', uses: [crates('A box pushed or pulled'), crates('The daily challenge solved: on its picture')] },
  bump: { group: 'Crates', what: 'It does not go there', uses: [crates('A wall or a box in the way'), hive('A wrong guess')] },
  zap: { group: 'Crates', what: 'A laser in the way', uses: [crates('A move into a beam')] },
  target: { group: 'Crates', what: 'A box on its target', uses: [crates('A box on its target'), crates('The daily challenge solved: on its picture'), menus('Win screen: with the stamp of a badge', 1.5, 0.5), menus('Win screen: with the Optimal badge', 2, 0.5)] },
  pickup: { group: 'Crates', what: 'Picked up', uses: [crates('A key'), crates('A magnet', 0.749), hive('All honey found: its card')] },
  click: { group: 'Crates', what: 'A mechanism', uses: [crates('A lock opens'), crates('A latch', 0.9), crates('A box sticks', 0.7, 0.8), crates('A belt carries', 0.6, 0.5), bubbles('A power-up taken in hand'), bubbles('Locks open', 1.1), hive('An empty cell opened', 0.85)] },
  teleport: { group: 'Crates', what: 'Gone and back', uses: [crates('The player teleports'), crates('A box teleports', 1.2)] },

  glide: { group: 'Crates', what: 'Over the ice', uses: [crates('Sliding on ice')] },
  crumble: { group: 'Crates', what: 'Small stones break away', uses: [crates('Crumbling floor gives way')] },
  paint: { group: 'Crates', what: 'A wet brush', uses: [crates('A box painted'), bubbles('A bubble takes a colour')] },

  shoot: { group: 'Bubbles', what: 'A shot', uses: [bubbles('A bubble or power-up leaves the cannon'), bubbles('A bomb flies to a new place', 0.8, 0.7)] },
  bounce: { group: 'Bubbles', what: 'Off the wall', uses: [bubbles('A shot turns on a wall or peg, higher each time'), crates('Turned by a deflector', 0.85, 0.6)] },
  land: { group: 'Bubbles', what: 'It sticks', uses: [bubbles('A shot sticks, nothing pops')] },
  pop: { group: 'Bubbles', what: 'A bubble pops', uses: [bubbles('Each of up to 8 bubbles, rising'), bubbles('The daily challenge solved: on its picture')] },
  blast: { group: 'Bubbles', what: 'A blast', uses: [bubbles('Blast and bomb bubbles'), bubbles('A breaker clears its row', 1.35, 0.6), bubbles('A turning breaker clears its line', 1.2, 0.6)] },
  swap: { group: 'Bubbles', what: 'Changed over', uses: [bubbles('The two bubbles swapped'), bubbles('The cannon changes a colour', 0.9, 0.8)] },
  drop: { group: 'Bubbles', what: 'Bubbles tumble away', uses: [bubbles('Bubbles that lost their hold'), bubbles('More than six: a second time, right after', 0.84, 0.85)] },
  melt: { group: 'Bubbles', what: 'A crack and a drip', uses: [bubbles('Ice melts')] },
  stone: { group: 'Bubbles', what: 'Set as stone', uses: [bubbles('A countdown runs out')] },
  bonus: { group: 'Bubbles', what: 'Counted up', uses: [bubbles('Each bubble left at a win, rising'), bubbles('Fireflies fly free', 1.5, 0.6)] },

  honey: { group: 'Hive', what: 'A sticky, warm drop', uses: [hive('A honey cell opened'), hive('The daily challenge solved: on its picture')] },

  star: { group: 'Win screen', what: 'A star', uses: [menus('Win screen: the first star'), menus('The second star', 1.26), menus('The third star', 1.5), bubbles('The power meter is full', 1.2, 0.7)] },
  stamp: { group: 'Win screen', what: 'A badge lands', uses: [menus('Win screen: each badge, with the ding of a box on its target')] },
};

export const JINGLES_USED: Record<Jingle, Use[]> = {
  win: [crates('A level won'), bubbles('A level won'), hive('A level won')],
  lose: [bubbles('Out of shots, or the board is full; Rush is over')],
};
export const MUSIC_USED: Record<Track, { name: string; key: string; uses: Use[] }> = {
  menu: { name: 'Menus', key: 'F major', uses: [menus('Everywhere outside a level')] },
  crates: { name: 'Crates', key: 'E♭ minor', uses: [crates('Every level'), hive('Every level')] },
  bubbles: { name: 'Bubbles', key: 'G major', uses: [bubbles('Every level, Rush and Zen')] },
};

/** A line of code that plays a sound. */
export type Place = { id: Sfx; in: Area; file: string; line: number };

/** Every place in the code (path from src/ -> text) that names a sound to play. */
export function placesIn(files: Record<string, string>, ids: readonly Sfx[]): Place[] {
  const out: Place[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (/\.test\.|\/dev\/|\.d\.ts$/.test(file)) continue;
    const area: Area = file.startsWith('crates/') ? 'Crates' : file.startsWith('bubbles/') ? 'Bubbles' : file.startsWith('hive/') ? 'Hive' : 'Menus';
    text.split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
      // sfx('x'), sound('x'), sfx={a ? 'x' : 'y'}, data-sfx="x", sfx: 'x', and a move's { id: 'x', delay }
      const said = [...l.matchAll(/\b(?:sfx|sound)\(((?:\(\)|[^()])*)|\bsfx=(?:"(\w+)"|\{([^}]*)\})|\bsfx: ('\w+')|\bid: ([^,]*'), delay/g)]
        .map((m) => (m[2] ? `'${m[2]}'` : m[1] ?? m[3] ?? m[4] ?? m[5] ?? '')).join(' ').replace(/===? '\w+'/g, '');
      for (const id of new Set([...said.matchAll(/'(\w+)'/g)].map((m) => m[1]))) {
        if ((ids as readonly string[]).includes(id)) out.push({ id: id as Sfx, in: area, file, line: i + 1 });
      }
    });
  }
  return out;
}
