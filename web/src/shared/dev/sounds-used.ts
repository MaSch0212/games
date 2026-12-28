// Where every sound is used, in plain words, for the development page /dev/sounds (SoundsPage.tsx). A new sound, or a
// sound used in another game, gets its line here; sounds-used.test.ts compares this list with the code.
import type { Jingle, Sfx, Track } from '../audio';

export type Area = 'Menus' | 'Crates' | 'Bubbles' | 'Hive' | 'Jewels' | 'Escape' | 'Marbles';
/** rate, gain: as the code plays it there (left out: as it is). */
export type Use = { in: Area; when: string; rate?: number; gain?: number };
export type SoundInfo = { group: 'Interface' | 'Levels' | 'Crates' | 'Bubbles' | 'Hive' | 'Jewels' | 'Escape' | 'Marbles' | 'Win screen'; what: string; uses: Use[] };

const use = (area: Area) => (when: string, rate?: number, gain?: number): Use => ({ in: area, when, rate, gain });
const menus = use('Menus'), crates = use('Crates'), bubbles = use('Bubbles'), hive = use('Hive'), jewels = use('Jewels'), escape = use('Escape'), marbles = use('Marbles');

export const SOUNDS_USED: Record<Sfx, SoundInfo> = {
  tap: { group: 'Interface', what: 'A button pressed', uses: [menus('Any button without a sound of its own'), menus('Editors: undo, redo and save by key'), menus('What\'s new: the next or previous page by key or swipe')] },
  choose: { group: 'Interface', what: 'One of several chosen', uses: [menus('Tabs, options, filters of a level list, the season\'s cards, chart or table'), crates('Rating a level with stars'), hive('The honey / empty switch', 1.122)] },
  on: { group: 'Interface', what: 'Switched on', uses: [menus('Switches, ticks and buttons that stay down'), menus('Turning a sound channel on; playing a solution'), hive('A hint shown; the clock running again')] },
  off: { group: 'Interface', what: 'Switched off', uses: [menus('Switches, ticks and buttons that stay down'), menus('Muting the music; pausing a solution'), hive('A hint, all hints or the tip hidden; the clock paused')] },
  open: { group: 'Interface', what: 'Something opens', uses: [menus('Links, dialogs, menus, drawers, folded lists'), crates('A door opens', undefined, 0.7)] },
  close: { group: 'Interface', what: 'Something closes', uses: [menus('Back, closing a dialog, menu, drawer or message'), crates('A door shuts', undefined, 0.7)] },
  slide: { group: 'Interface', what: 'A slider moved', uses: [menus('The volume of the effects')] },
  found: { group: 'Interface', what: 'Something earned', uses: [menus('An achievement or an outfit pops up')] },

  undo: { group: 'Levels', what: 'A step back', uses: [crates('Undo'), bubbles('Undo'), jewels('Undo'), escape('Undo'), marbles('Undo')] },
  restart: { group: 'Levels', what: 'Everything back', uses: [crates('Restart'), bubbles('Restart, also in Rush and Zen'), hive('Restart'), jewels('Restart'), escape('Restart'), marbles('Restart')] },
  fall: { group: 'Crates', what: 'A box drops into a hole', uses: [crates('A box falls into a hole')] },
  tip: { group: 'Levels', what: 'An idea', uses: [crates('A tip shown'), hive('A tip shown'), hive('A tip charged', 1.335), jewels('A tip shown'), escape('A tip shown'), marbles('A tip shown')] },
  stuck: { group: 'Levels', what: 'It cannot be won any more', uses: [crates('No solution from here'), bubbles('No win from here'), escape('No solution from here'), marbles('No solution from here')] },

  step: { group: 'Crates', what: 'A step', uses: [crates('Every move without a box'), marbles('The cat goes a step on', 1.3, 0.5)] },
  push: { group: 'Crates', what: 'A box moves', uses: [crates('A box pushed or pulled'), crates('The daily challenge solved: on its picture'), marbles('A dispenser pushes its next box out', 1.1, 0.8)] },
  bump: { group: 'Crates', what: 'It does not go there', uses: [crates('A wall or a box in the way'), hive('A wrong guess'), jewels('A swap that lines up nothing', undefined, 0.6), jewels('Something that cannot be moved'), escape('A block that cannot move, or an exit that does not take it'), marbles('A box that is not free')] },
  zap: { group: 'Crates', what: 'A laser in the way', uses: [crates('A move into a beam')] },
  target: { group: 'Crates', what: 'A box on its target', uses: [crates('A box on its target'), crates('The daily challenge solved: on its picture'), menus('Win screen: with the stamp of a badge', 1.5, 0.5), menus('Win screen: with the Optimal badge', 2, 0.5), jewels('The goal of a level reached'), escape('A block has left, a note higher each time', undefined, 0.8)] },
  pickup: { group: 'Crates', what: 'Picked up', uses: [crates('A key'), crates('A magnet', 0.749), hive('All honey found: its card'), jewels('A special jewel is made: Ember', 1.122, 0.8), jewels('Thunder', 1.26, 0.8), jewels('Prism', 1.5, 0.8), jewels('Aurora', 2, 0.8), jewels('A key has reached the bottom')] },
  click: { group: 'Crates', what: 'A mechanism', uses: [crates('A lock opens'), crates('A latch', 0.9), crates('A box sticks', 0.7, 0.8), crates('A belt carries', 0.6, 0.5), bubbles('A power-up taken in hand'), bubbles('Locks open', 1.1), hive('An empty cell opened', 0.85), jewels('A chain opens'), jewels('Rush: each of the last seconds', 1.3), escape('A block\'s lock springs open'), escape('An exit\'s lock springs open', 0.9), marbles('A key opens a lock'), marbles('A chain falls off', 0.8), marbles('A turntable turns', 0.6, 0.7), marbles('A roller is wound up to its end', 0.9, 0.8)] },
  teleport: { group: 'Crates', what: 'Gone and back', uses: [crates('The player teleports'), crates('A box teleports', 1.2)] },

  glide: { group: 'Crates', what: 'Over the ice', uses: [crates('Sliding on ice')] },
  crumble: { group: 'Crates', what: 'Small stones break away', uses: [crates('Crumbling floor gives way'), jewels('A stone cracks'), marbles('A geode bursts', 0.85), marbles('Glass breaks: with the clink', 1.5, 0.6), marbles('The ice of a tray cracks', 1.6, 0.55)] },
  paint: { group: 'Crates', what: 'A wet brush', uses: [crates('A box painted'), bubbles('A bubble takes a colour'), escape('A block takes a colour')] },

  shoot: { group: 'Bubbles', what: 'A shot', uses: [bubbles('A bubble or power-up leaves the cannon'), bubbles('A bomb flies to a new place', 0.8, 0.7)] },
  bounce: { group: 'Bubbles', what: 'Off the wall', uses: [bubbles('A shot turns on a wall or peg, higher each time'), crates('Turned by a deflector', 0.85, 0.6)] },
  land: { group: 'Bubbles', what: 'It sticks', uses: [bubbles('A shot sticks, nothing pops')] },
  pop: { group: 'Bubbles', what: 'A bubble pops', uses: [bubbles('Each of up to 8 bubbles, rising'), bubbles('The daily challenge solved: on its picture')] },
  blast: { group: 'Bubbles', what: 'A blast', uses: [bubbles('Blast and bomb bubbles'), bubbles('A breaker clears its row', 1.35, 0.6), bubbles('A turning breaker clears its line', 1.2, 0.6), jewels('An Ember goes off', 0.85, 0.9), jewels('An Aurora goes off', 1.1, 0.9), jewels('A fuse runs out'), escape('A bomb runs out', undefined, 0.8)] },
  swap: { group: 'Bubbles', what: 'Changed over', uses: [bubbles('The two bubbles swapped'), bubbles('The cannon changes a colour', 0.9, 0.8), marbles('Chameleons swap their colours', undefined, 0.5)] },
  drop: { group: 'Bubbles', what: 'Bubbles tumble away', uses: [bubbles('Bubbles that lost their hold'), bubbles('More than six: a second time, right after', 0.84, 0.85)] },
  melt: { group: 'Bubbles', what: 'A crack and a drip', uses: [bubbles('Ice melts'), jewels('Frost melts'), escape('The last ice of a block melts'), escape('An exit thaws', 0.9)] },
  stone: { group: 'Bubbles', what: 'Set as stone', uses: [bubbles('A countdown runs out'), jewels('Dig: the board goes a row deeper', undefined, 0.7)] },
  bonus: { group: 'Bubbles', what: 'Counted up', uses: [bubbles('Each bubble left at a win, rising'), bubbles('Fireflies fly free', 1.5, 0.6), jewels('A lantern is caught', 1.5, 0.8)] },

  honey: { group: 'Hive', what: 'A sticky, warm drop', uses: [hive('A honey cell opened'), hive('The daily challenge solved: on its picture')] },

  gem: { group: 'Jewels', what: 'A jewel in hand', uses: [jewels('A jewel picked up')] },
  trade: { group: 'Jewels', what: 'Two change places', uses: [jewels('Two jewels swapped'), jewels('A block of four turned', 0.85)] },
  match: { group: 'Jewels', what: 'A line rings', uses: [jewels('A line cleared, a note higher with each step of a cascade'), jewels('Each jewel a Prism\'s sunbeam reaches, rising', undefined, 0.4), jewels('The daily challenge solved: on its picture')] },
  settle: { group: 'Jewels', what: 'One jewel lands on another', uses: [jewels('A jewel touches down after its fall'), marbles('Glass cracks, or breaks', 0.75), marbles('A star goes out: the belt got too full for it', 0.6)] },
  thunder: { group: 'Jewels', what: 'Lightning', uses: [jewels('A Thunder goes off', undefined, 0.9), jewels('An Aurora, or a Thunder with an Ember: with the blast', undefined, 0.7)] },
  prism: { group: 'Jewels', what: 'Light in all colours', uses: [jewels('A Prism goes off', undefined, 0.8)] },
  away: { group: 'Jewels', what: 'It drifts off', uses: [jewels('A lantern gets away')] },
  shuffle: { group: 'Jewels', what: 'All poured out and back', uses: [jewels('No move left: the board is shuffled')] },

  block: { group: 'Escape', what: 'A big block on the floor', uses: [escape('A block put down'), escape('A block taken hold of', 1.45, 0.4)] },
  rub: { group: 'Escape', what: 'Along the floor', uses: [escape('The held block comes a cell further')] },
  leave: { group: 'Escape', what: 'Out through the gate', uses: [escape('A block leaves, or goes through and loses a layer'), escape('The daily challenge solved: on its picture')] },
  peel: { group: 'Escape', what: 'A shell splits', uses: [escape('A block loses its outer colour'), marbles('The colour of a mystery box or tray shows', 1.3, 0.5), marbles('A parcel is unwrapped', 0.9), marbles('A roller is wound up by a square', 0.75, 0.7), marbles('Wool comes off its trays', 1.1)] },
  smash: { group: 'Escape', what: 'Boards clatter', uses: [escape('A crate falls apart'), marbles('A board of a crate breaks', 1.3, 0.5), marbles('The last board: the crate is gone')] },
  gate: { group: 'Escape', what: 'A shutter closes', uses: [escape('An exit has taken its last block', 0.85), escape('Shutters go up and down, with every move', undefined, 0.35), escape('An exit turns to its other colour', 1.35, 0.45), marbles('A steel plate lifts', 1.2, 0.7), marbles('A bolt slides out', 1.4, 0.6), marbles('A double floor comes up', 0.75, 0.8), marbles('A gate opens or shuts, with every box', 1.5, 0.45)] },

  'box-open': { group: 'Marbles', what: 'A lid springs open', uses: [marbles('A box opened'), marbles('The box tied to it opens too', 1.12, 0.7), marbles('A chest bursts open', 0.8)] },
  'marble-pour': { group: 'Marbles', what: 'A boxful through the funnel', uses: [marbles('The marbles of a box run onto the belt')] },
  'marble-tick': { group: 'Marbles', what: 'A marble in its hollow', uses: [marbles('Each marble a tray takes')] },
  'tray-full': { group: 'Marbles', what: 'A tray claps shut and pops', uses: [marbles('A tray is full and goes, a note higher with each in a row'), marbles('All the moons are there and fly off', 1.5, 0.9)] },
  'belt-warn': { group: 'Marbles', what: 'The machine knocks twice', uses: [marbles('The belt is nearly full')] },
  'belt-over': { group: 'Marbles', what: 'Marbles spill off', uses: [marbles('The belt runs over')] },
  hiss: { group: 'Marbles', what: 'The cat hisses', uses: [marbles('The cat tapped')] },
  purr: { group: 'Marbles', what: 'The cat purrs', uses: [marbles('The cat stroked, again and again while it goes on')] },

  star: { group: 'Win screen', what: 'A star', uses: [menus('Win screen: the first star'), menus('The second star', 1.26), menus('The third star', 1.5), bubbles('The power meter is full', 1.2, 0.7), jewels('A time jewel: more time'), jewels('A treasure is dug up', 0.749)] },
  stamp: { group: 'Win screen', what: 'A badge lands', uses: [menus('Win screen: each badge, with the ding of a box on its target')] },
};

export const JINGLES_USED: Record<Jingle, Use[]> = {
  win: [crates('A level won'), bubbles('A level won'), hive('A level won'), jewels('A level won'), escape('A level won'), marbles('A level won')],
  lose: [bubbles('Out of shots, or the board is full; Rush is over'), jewels('A level lost, or a run is over'), escape('A bomb ran out'), marbles('The belt has run over')],
};
export const MUSIC_USED: Record<Track, { name: string; key: string; uses: Use[] }> = {
  menu: { name: 'Menus', key: 'F major', uses: [menus('Everywhere outside a level')] },
  crates: { name: 'Crates', key: 'E♭ minor', uses: [crates('Every level')] },
  bubbles: { name: 'Bubbles', key: 'C, with the notes of G major', uses: [bubbles('Every level')] },
  'bubbles-zen': { name: 'Bubbles Zen', key: 'C, with the notes of G major', uses: [bubbles('Zen')] },
  'bubbles-rush': { name: 'Bubbles Rush', key: 'C, with the notes of G major', uses: [bubbles('Rush')] },
  hive: { name: 'Hive', key: 'F, with the notes of E♭ major', uses: [hive('Every level')] },
  jewels: { name: 'Jewels', key: 'G♯ minor', uses: [jewels('Every level, and every mode but Zen and Rush')] },
  'jewels-zen': { name: 'Jewels Zen', key: 'G♯ minor', uses: [jewels('Zen')] },
  'jewels-rush': { name: 'Jewels Rush', key: 'G♯ minor', uses: [jewels('Rush')] },
  escape: { name: 'Escape', key: 'D minor, opening into F major', uses: [escape('Every level')] },
  marbles: { name: 'Marbles', key: 'A, with the notes of D major', uses: [marbles('Every level')] },
};

/** A line of code that plays a sound. */
export type Place = { id: Sfx; in: Area; file: string; line: number };

/** Every place in the code (path from src/ -> text) that names a sound to play. */
export function placesIn(files: Record<string, string>, ids: readonly Sfx[]): Place[] {
  const out: Place[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (/\.test\.|\/dev\/|\.d\.ts$/.test(file)) continue;
    const area: Area = file.startsWith('crates/') ? 'Crates' : file.startsWith('bubbles/') ? 'Bubbles' : file.startsWith('hive/') ? 'Hive' : file.startsWith('jewels/') ? 'Jewels' : file.startsWith('escape/') ? 'Escape' : file.startsWith('marbles/') ? 'Marbles' : 'Menus';
    text.split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
      // sfx('x'), sound('x'), sfx={a ? 'x' : 'y'}, data-sfx="x", sfx: 'x', a move's { id: 'x', delay }, and a rule's { id: 'x' } in sounds.ts
      const said = [...l.matchAll(/\b(?:sfx|sound)\(((?:\(\)|[^()])*)|\bsfx=(?:"([\w-]+)"|\{([^}]*)\})|\bsfx: ('[\w-]+')|\bid: ([^,]*'), delay/g)]
        .map((m) => (m[2] ? `'${m[2]}'` : m[1] ?? m[3] ?? m[4] ?? m[5] ?? '')).join(' ').replace(/===? '[\w-]+'/g, '');
      const ruled = file.endsWith('/sounds.ts') ? (l.match(/\bid: '[\w-]+'/g) ?? []).join(' ') : '';
      for (const id of new Set([...(said + ' ' + ruled).matchAll(/'([\w-]+)'/g)].map((m) => m[1]))) {
        if ((ids as readonly string[]).includes(id)) out.push({ id: id as Sfx, in: area, file, line: i + 1 });
      }
    });
  }
  return out;
}
