// The overview's parts for the development page (/dev/ui), and the whole overview at /dev/ui?hub, with an invented game.
import { createSignal } from 'solid-js';
import type { HubGame, LevelResult } from '../hub/game';
import { HubPage } from '../hub/Hub';
import { LevelCard } from '../hub/LevelCard';
import { LevelFilter } from '../hub/LevelList';
import { TodayCard } from '../hub/Levels';
import { LevelTile } from '../hub/LevelTile';
import { workshopViews, type OtherLevel, type OwnLevel } from '../hub/Workshop';
import { ShelfCard } from '../hub/ShelfCard';
import { createLevelFilters } from '../LevelFilters';

type L = { n: number; tier: number };
const LEVELS: L[] = Array.from({ length: 300 }, (_, i) => ({ n: i + 1, tier: 1 + (i * 7) % 5 }));
const TIERS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
const DONE = 59;
const result = (l: L): LevelResult | null => (l.n > DONE ? null : { stars: 1 + (l.n * 5) % 3, tip: l.n % 9 === 0, first: l.n % 3 === 0, second: l.n % 6 === 0 });
const nothing = (name: string) => () => ({ main: () => <p>{name}: nothing here in this example</p> });

const NAMES = ['Corner trouble', 'Two ways out', 'The long corridor', 'Snowed in', 'Lena’s maze', 'Nine boxes'];
const OTHERS: OtherLevel[] = Array.from({ length: 24 }, (_, i) => ({ id: String(50 + i), name: NAMES[i % 6], author: ['Lena', 'Jonas', ''][i % 3] }));
const [mine, setMine] = createSignal<OwnLevel[]>([
  { id: '3', name: 'My cellar', updatedAt: Date.now(), check: { status: 'ok' } },
  { id: '61', name: 'Attic', updatedAt: Date.now() },
  { id: '62', name: 'Dead end', updatedAt: Date.now() - 9 * 864e5, check: { status: 'unsolvable' } },
  { id: '7', name: 'First try', updatedAt: Date.now() - 20 * 864e5, publishedAt: new Date(Date.now() - 12 * 864e5).toISOString(), check: { status: 'ok' } },
]);

const example: HubGame = {
  id: 'crates', title: 'Example', mark: 'Beta', path: '/dev/ui',
  badges: { first: 'Flawless', second: 'Optimal', notFirst: 'Not flawless yet', whyFirst: 'solved, but with an undo', notSecond: 'Not optimal yet', whySecond: 'solved, but not in the fewest moves', goSecond: 'Go for Optimal' },
  done: (l) => l.n <= DONE, result, tier: (l) => ({ tier: l.tier, name: TIERS[l.tier - 1] }), picture: () => '', missing: (goal, l) => (goal === 'stars' ? (result(l)?.stars ?? 0) < 3 : goal === 'flawless' ? !result(l)?.first : !result(l)?.second),
  levels: () => ({ list: () => LEVELS, state: () => 'ok', retry: () => {}, playable: (i) => i <= DONE, next: () => DONE, lesson: { is: (l) => l.n % 10 === 1, text: 'Teaches a clue' }, intro: { until: 30, text: 'All clues taught' } }),
  today: () => ({ waiting: true, solved: false, days: 5 }), refresh: () => {},
  challenges: [{ id: 'daily', name: 'Daily', make: nothing('Daily') }, { id: 'holidays', name: 'Holidays', make: nothing('Holidays') }],
  endless: [{ id: 'endless', name: 'Endless', make: nothing('Endless') }],
  workshop: workshopViews<OwnLevel, OtherLevel>({
    intro: 'Build your own rooms, and share the ones you like.', first: 'Place walls and boxes.', mine, owns: () => false,
    remove: (l) => setMine((all) => all.filter((x) => x !== l)), copy: () => 'copy', check: () => {}, problem: () => 'No solution', share: () => null,
    shared: () => OTHERS, sharedState: () => 'ok', refresh: () => {},
    level: (l) => ('check' in l && l.check?.status !== 'ok' ? null : { n: Number(l.id), tier: 1 + Number(l.id) % 5 }), measure: () => '44 moves', picture: () => '',
  }),
  help: () => null,
};

export const HubExample = () => <HubPage game={example} />;

export function HubParts() {
  const filters = createLevelFilters<L>((goal, l) => example.done(l) && example.missing(goal, l));
  const tile = { href: '/dev/ui', badges: example.badges };
  return (
    <>
      <div class="ui-page-cols">
        <LevelCard href="/dev/ui" kicker="Next up" title="Level 60" tier={{ tier: 4, name: 'Expert' }} />
        <LevelCard href="/dev/ui" kicker="In play" title="Level 7" play="Resume" tier={{ tier: 5, name: 'Extreme', mark: 'extreme' }} />
        <TodayCard game={example} />
      </div>
      <div class="ui-levels">
        <LevelTile n={1} {...tile} tier={{ tier: 1, name: 'Easy' }} result={{ stars: 3, first: true, second: true }} />
        <LevelTile n={2} {...tile} tier={{ tier: 2, name: 'Medium' }} result={{ stars: 2, first: true }} lesson="Teaches a clue" />
        <LevelTile n={3} {...tile} tier={{ tier: 3, name: 'Hard' }} result={{ stars: 1, tip: true }} />
        <LevelTile n={4} {...tile} tier={{ tier: 4, name: 'Expert' }} next />
        <LevelTile n={5} {...tile} tier={{ tier: 5, name: 'Master' }} />
        <LevelTile n={6} {...tile} tier={{ tier: 5, name: 'Extreme', mark: 'extreme' }} inPlay />
        <LevelTile n={7} {...tile} tier={{ tier: 5, name: 'Unfair', mark: 'unfair' }} />
        <LevelTile n={8} {...tile} tier={{ tier: 2, name: 'Medium' }} locked />
      </div>
      <div class="ui-page-row"><LevelFilter hub={{ game: example, filters, go: () => {}, returned: false }} levels={LEVELS} every="every level of the campaign" /></div>
    </>
  );
}

export function ShelfParts() {
  const menu = (name: string) => ({ label: `${name}: more`, open: false, onOpen: () => {} });
  return (
    <div class="ui-page-cols">
      <ShelfCard name="My cellar" line="Can be shared · 44 moves" tier={{ tier: 3, name: 'Hard' }} result={{ stars: 3 }} play={{ label: 'Play My cellar', href: '/dev/ui' }} menu={menu('My cellar')} />
      <ShelfCard name="Attic" line="Changed today" sign={{ text: 'Not checked', kind: 'help' }} play={{ label: 'Play Attic' }} menu={menu('Attic')} />
      <ShelfCard name="Dead end" line="Changed on 14 December" sign={{ text: 'No solution', kind: 'bad' }} play={{ label: 'Play Dead end', href: '/dev/ui' }} menu={menu('Dead end')} />
      <ShelfCard name="First try" line="" news={{ text: 'Link copied' }} tier={{ tier: 1, name: 'Easy' }} play={{ label: 'Play First try', href: '/dev/ui' }} menu={menu('First try')} />
      <ShelfCard name="Corner trouble" line="by Lena" tier={{ tier: 4, name: 'Expert' }} result={{ stars: 2 }} play={{ label: 'Play Corner trouble', href: '/dev/ui' }} />
    </div>
  );
}
