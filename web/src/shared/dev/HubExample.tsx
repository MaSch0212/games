// The overview's parts for the development page (/dev/ui), and the whole overview at /dev/ui?hub, with an invented game.
import type { HubGame, LevelResult } from '../hub/game';
import { HubPage } from '../hub/Hub';
import { LevelCard } from '../hub/LevelCard';
import { LevelFilter } from '../hub/LevelList';
import { TodayCard } from '../hub/Levels';
import { LevelTile } from '../hub/LevelTile';
import { createLevelFilters } from '../LevelFilters';

type L = { n: number; tier: number };
const LEVELS: L[] = Array.from({ length: 300 }, (_, i) => ({ n: i + 1, tier: 1 + (i * 7) % 5 }));
const TIERS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
const DONE = 59;
const result = (l: L): LevelResult | null => (l.n > DONE ? null : { stars: 1 + (l.n * 5) % 3, tip: l.n % 9 === 0, first: l.n % 3 === 0, second: l.n % 6 === 0 });
const nothing = (name: string) => () => ({ main: () => <p>{name}: nothing here in this example</p> });

const example: HubGame = {
  id: 'crates', title: 'Example', mark: 'Beta', path: '/dev/ui',
  badges: { first: 'Flawless', second: 'Optimal', notSecond: 'Not Optimal', goSecond: 'Go for Optimal' },
  done: (l) => l.n <= DONE, result, tier: (l) => ({ tier: l.tier, name: TIERS[l.tier - 1] }), picture: () => '', missing: (goal, l) => (goal === 'stars' ? (result(l)?.stars ?? 0) < 3 : goal === 'flawless' ? !result(l)?.first : !result(l)?.second),
  levels: () => ({ list: () => LEVELS, state: () => 'ok', retry: () => {}, playable: (i) => i <= DONE, next: () => DONE, lesson: { is: (l) => l.n % 10 === 1, text: 'Teaches a clue' }, intro: { until: 30, text: 'All clues taught' } }),
  today: () => ({ waiting: true, solved: false, days: 5 }), refresh: () => {},
  challenges: [{ id: 'daily', name: 'Daily', make: nothing('Daily') }, { id: 'holidays', name: 'Holidays', make: nothing('Holidays') }],
  endless: [{ id: 'endless', name: 'Endless', make: nothing('Endless') }], workshop: [{ id: 'workshop', name: 'Workshop', make: nothing('Workshop') }],
  help: () => null,
};

export const HubExample = () => <HubPage game={example} />;

export function HubParts() {
  const filters = createLevelFilters<L>(example.missing);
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
      <div class="ui-page-row"><LevelFilter hub={{ game: example, filters, go: () => {}, returned: false }} /></div>
    </>
  );
}
