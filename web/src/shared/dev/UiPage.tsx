// Every shared part of the look in all its states (docs/ui-style.md). Development only: App.tsx leaves the route
// out of a production build. A new part gets a section here; shared/ui/guide.test.ts checks it.
import { useSearchParams } from '@solidjs/router';
import { createSignal, For, Show, type JSX } from 'solid-js';
import { detectLang, setLang } from '../i18n';
import { setTheme, theme } from '../theme';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FitLine, FixedValue } from '../ui/FixedValue';
import { Progress } from '../ui/Progress';
import { Badges, Stars, TierBars } from '../ui/Signs';
import { Avatar } from '../ui/Avatar';
import { Choice } from '../ui/Choice';
import { Slider } from '../ui/Slider';
import { TextField } from '../ui/TextField';
import { Toggle } from '../ui/Toggle';
import { RangeBar, type Range } from '../ui/RangeBar';
import { Drawer } from '../ui/Drawer';
import { HubExample, HubParts, ShelfParts } from './HubExample';
import { PlayExample } from './PlayExample';
import { EditExample, EditParts } from './EditExample';
import { GamePicker, type PickGame } from '../ui/GamePicker';
import { Menu, MenuItem, MenuLine } from '../ui/Menu';
import { Dialog } from '../ui/Dialog';
import { BetaDialog } from '../BetaNotice';
import { Icon } from '../Icon';
import { HelpBook, HelpSwitch, type HelpGroup } from '../HelpBook';
import { MuchNew } from '../MuchNew';
import { ask, QuestionHost } from '../ui/Question';
import { Bubble } from '../ui/Bubble';
import { Loading, PimLoading, Skeleton } from '../ui/Loading';
import { Pim } from '../ui/Pim';
import { Message } from '../ui/Message';
import { OfflineLine, StateCard } from '../ui/StateCard';
import { BackButton } from '../page/BackButton';
import { PageFrame } from '../page/PageFrame';
import { HolidayEdge, HolidayTop } from '../page/HolidayEdge';
import { endlessView } from '../hub/Endless';
import type { AnyLevel, Hub, HubGame } from '../hub/game';
import { FeatureTiles, FeatureWay } from '../hub/FeatureChoice';
import { MakeLevel } from '../hub/MakeLevel';
import { OptionsDialog, type OptionsOf } from '../hub/OptionsDialog';
import type { EndlessOptions } from '../hub/options';
import { createLevelFilters } from '../LevelFilters';
import type { TierRange } from '../tier-range';
import { HOLIDAYS, HOLIDAY_ICON, type HolidayId } from '../holiday';
import { AppPage } from '../page/AppPage';
import { BoardCard, type SmallBoard } from '../hub/BoardCard';
import { modeView } from '../hub/ModeView';
import { HolidayBoard } from '../hub/HolidayBoard';
import { holidaysView } from '../hub/Holidays';
import { SeasonCard } from '../hub/SeasonCard';
import { exampleGame, exampleHolidays, exampleSet, EXAMPLE_DAY } from './holidays-example';
import { dailyView, type DailyGame } from '../hub/Daily';
import type { Day } from '../hub/Day';
import { PlayersCard, type Player } from '../hub/Players';
import { WeekPicker } from '../hub/WeekPicker';
import { CrateWeek } from '../../crates/ui/CrateWeek';
import { BubbleWeek } from '../../bubbles/ui/BubbleWeek';
import { JewelWeek } from '../../jewels/ui/JewelWeek';
import { EscapeWeek } from '../../escape/ui/EscapeWeek';
import { MarblesWeek } from '../../marbles/ui/MarblesWeek';
import { CombWeek } from '../../hive/ui/CombWeek';
import { VolumeRow } from '../VolumeRow';
import { NewsDialog } from '../WhatsNew';
import { NEWS, type News } from '../news';
import { achievements } from '../../achievements/store';
import { UsernameField } from '../UsernameField';
import { EditGames } from '../../home/EditGames';
import { GameArt } from '../../home/GameArt';
import { GameIcon, Games, GameTile } from '../../home/Games';
import { HomeContent } from '../../home/HomePage';
import { carryOn, todayOf, type Shown } from '../../home/pick';
import type { Game } from '../games';
import type { Today } from '../../home/game';
import './ui-page.css';

const boardOf = (state: 'ok' | 'failed', names: string[]): SmallBoard => {
  const entry = (username: string, i: number) => ({ rank: i + 1, username, score: 298000 - i * 17000, stars: 0, badges: 0, solved: 0 });
  return { id: 'bubbles-rush', on: () => true, state: () => state, retry: () => {}, board: () => ({ game: 'bubbles', mode: 'rush', unit: 'ms', levels: 0, entries: names.map(entry), me: names.length ? { ...entry('Me', 7), me: true } : null }) };
};

const ENDLESS_START: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 2], tilings: ['hex', 'oct', 'blocks'] };
const ENDLESS_OPTIONS: OptionsOf = {
  features: { title: 'Features', items: ['Ice', 'Doors', 'Lasers', 'Keys', 'Holes', 'Paint'].map((name) => ({ id: name.toLowerCase(), name })) },
  sizes: ['Small', 'Medium', 'Large'], cells: [{ id: 'hex', name: 'Hexagons' }, { id: 'oct', name: 'Octagons' }, { id: 'blocks', name: 'Blocks' }], pictures: () => ({}),
};

const BADGES = { first: 'Flawless', second: 'Optimal', notFirst: '', whyFirst: '', notSecond: '', whySecond: '', goSecond: '' };
const HARD = { tier: 3, name: 'Hard' };
/** A week with every state a day can have, today's on Thursday. */
const WEEK: Day[] = (['solved', 'solved', 'open', 'open', 'none', 'locked', 'locked'] as const).map((state, index) => ({
  date: `2026-12-${21 + index}`, index, state, today: index === 3, badges: BADGES, tier: HARD, href: state === 'solved' || state === 'open' ? '/dev/ui' : undefined,
  result: state === 'solved' ? { stars: 3 - index, tip: index === 1, first: index === 0, second: index === 0 } : null, late: index === 1,
}));
const PLAYERS: Player[] = [
  { rank: 1, username: 'Ann', stars: 3, moves: 58, days: 12, flawless: true, optimal: true }, { rank: 2, username: 'A rather long name here', stars: 3, moves: 61, days: 3, flawless: true },
  { rank: 3, username: 'Bo', stars: 2, moves: 74, days: 1, assisted: true }, { rank: 0, username: 'Cy', stars: 0, days: 5, waiting: true },
];
const players = (failed = false) => ({ answer: () => ({ date: '2026-12-24', solved: 3, count: 23, entries: PLAYERS, me: null }), failed: () => failed, load: () => {} });
const WORDS = { result: (r: { moves?: number }) => `${r.moves} moves`, badges: BADGES };
/** The whole view as a game brings it, with two days of levels. */
const EXAMPLE: DailyGame = {
  today: () => '2026-12-22', state: () => 'ok', refresh: () => {}, streak: () => 1, onTime: () => true, theme: () => ({ text: 'This week’s theme: Ice', pictures: [] }), intro: 'A new level every day.',
  weeks: () => [{ monday: '2026-12-21', theme: 'ice', days: WEEK.map((d, i) => ({ date: d.date, level: i < 2 ? { id: d.date, date: d.date, done: i === 0 } : null })) }],
  week: CrateWeek, players: (date) => `/api/daily/${date}/players`, result: () => '58 moves', solved: () => {},
};
const EXAMPLE_HUB = { game: { id: 'example', path: '/dev/ui', badges: BADGES, done: (l) => l.done, result: (l) => (l.done ? { stars: 3 } : null), tier: () => HARD, picture: () => '' } as Partial<HubGame> } as Hub;

const PICK_ALL: PickGame = { id: 'overall', name: 'Overall', icon: 'podium', value: '#5' };
const PICK_REAL = [['crates', 'Crates', 'package'], ['bubbles', 'Bubbles', 'bubbles'], ['hive', 'Hive', 'hexagon'], ['jewels', 'Jewels', 'gem'], ['escape', 'Escape', 'door-open'], ['marbles', 'Marbles', 'circle-dot']];
const PICK_MADE_UP = ['Lanterns', 'Rockets', 'Bridges', 'Snowfall', 'A rather long name', 'Compass', 'Fences', 'Orbits', 'Mountains', 'Stickers', 'Footprints', 'Doors', 'Magnets', 'Hearts', 'Moonlight', 'Pickaxe', 'Palette', 'Fireworks', 'Crowns'];
const PICK_ICONS = ['lantern', 'rocket', 'bridge', 'snowflake', 'scroll-text', 'compass', 'fence', 'orbit', 'mountain', 'sticker', 'footprints', 'door-closed', 'magnet', 'heart', 'moon', 'pickaxe', 'palette', 'party-popper', 'crown'];
/** The first `n` of 24 games, most of them made up; some have no value, some a long one. */
const pickGames = (n: number): PickGame[] => [...PICK_REAL, ...PICK_MADE_UP.map((name, i) => [`made-up-${i}`, name, PICK_ICONS[i]])].slice(0, n)
  .map(([id, name, icon], i) => ({ id, name, icon, value: i % 7 === 3 ? undefined : i % 7 === 5 ? '12 h 40 min' : `#${i * 3 + 1}`, says: i % 7 === 5 ? '12 hours 40 minutes' : `place ${i * 3 + 1}` }));
function PickExample(props: { games: number }) {
  const [game, setGame] = createSignal('overall');
  return <GamePicker label="Choose a game" all={PICK_ALL} games={pickGames(props.games)} value={game()} onChange={setGame} />;
}

/** The same games as Home shows them: the real ones with their pictures, one of them in beta, the made-up ones without; every state a game can be in. */
const homeGames = (n: number, solved = false): Shown[] => pickGames(n).map(({ id, name, icon }, i) => {
  const real = i < PICK_REAL.length, today: Today = solved || i % 7 === 0 ? 'solved' : i % 7 === 4 ? 'none' : 'open';
  const game: Game = { id, title: name, icon, path: '/dev/ui', beta: i === 3, ...(real && { picture: `/game-icons/${id}.svg`, cover: `/covers/${id}.webp`, coverLight: `/covers/${id}-light.webp` }) };
  return { game, id, title: name, path: game.path, view: i % 11 === 10 ? null : {
    ready: true, done: (i * 137) % 700, total: 710, next: { href: '/dev/ui', text: String(((i * 137) % 700) + 1) }, today, todayHref: '/dev/ui', tier: ['Easy', 'Medium', 'Hard', 'Expert'][i % 4], streak: i % 3 ? i * 5 : 0,
  } };
});

const SECTIONS: { name: string; view: () => JSX.Element }[] = [
  { name: 'Button', view: () => (
    <>
      <div class="ui-page-row">
        <Button icon="play" kind="gold">Next level</Button>
        <Button icon="pencil">Edit a copy</Button>
        <Button icon="trash-2" kind="red">Delete for good</Button>
        <Button kind="quiet">Not now</Button>
        <Button disabled icon="undo-2">Undo</Button>
        <Button href="/settings" icon="settings">A link</Button>
      </div>
      <div class="ui-page-row">
        <Button shape="tile" icon="undo-2">Undo</Button>
        <Button shape="tile" icon="lightbulb">Tip</Button>
        <Button shape="tile" icon="pencil" pressed>Pencil</Button>
        <Button shape="tile" icon="rotate-ccw" disabled>Restart</Button>
        <Button shape="round" icon="menu" label="More" sfx="open" />
        <Button shape="round" icon="funnel" label="Filters" />
        <Button shape="round" icon="search" label="Search" />
        <Button shape="round" icon="arrow-right" label="Skip" />
        <Button shape="round" icon="cloud-off" label="No connection" />
      </div>
    </>
  ) },
  { name: 'Card, Progress', view: () => (
    <div class="ui-page-cols">
      <Card label="An ordinary card"><b>An ordinary card</b><br />59 of 710 levels<br /><br /><Progress value={59} max={710} label="Levels solved" /></Card>
      <Card label="The one that matters most" lit><b>The one that matters most</b><br />All solved<br /><br /><Progress value={1} max={1} label="Levels solved" /></Card>
      <Card href="/crates" label="Crates"><b>A card that leads somewhere</b><br />Pressed as a whole.</Card>
    </div>
  ) },
  { name: 'Signs, FixedValue', view: () => (
    <>
      <div class="ui-page-row"><For each={['Easy', 'Medium', 'Hard', 'Expert', 'Master']}>{(n, i) => <TierBars tier={i() + 1} name={n} />}</For><TierBars tier={4} name="Expert" size={26} /></div>
      <div class="ui-page-row"><For each={[0, 1, 2, 3]}>{(n) => <Stars n={n} />}</For><Stars n={3} tip /><Stars n={2} size={30} /></div>
      <div class="ui-page-row"><Badges first="Flawless" /><Badges second="Optimal" /><Badges first="Flawless" second="Optimal" /><Badges first="Flawless" second="Optimal" size={32} /></div>
      <div class="ui-page-row"><For each={['0:07', '59:59', '1:23:45', '101:23:45']}>{(v) => <span class="ui-page-box"><FixedValue value={v} usual="59:59" /></span>}</For></div>
      <For each={['Happy Easter!', 'Happy Advent! Door 23 is open']}>{(v) => <div style={{ width: '200px', 'font-size': '18px', 'font-weight': 700 }}><FitLine text={v} /></div>}</For>
    </>
  ) },
  { name: 'Choice, Toggle, Slider, TextField', view: () => {
    const [part, setPart] = createSignal<'daily' | 'holidays' | 'rush'>('daily');
    const [many, setMany] = createSignal('Hat');
    const [on, setOn] = createSignal(true);
    const [volume, setVolume] = createSignal(0.5);
    const [name, setName] = createSignal('Pim');
    return (
      <>
        <div class="ui-page-row">
          <Choice label="Challenges" value={part()} onChange={setPart} options={[{ id: 'daily', name: 'Daily', icon: 'calendar-days' }, { id: 'holidays', name: 'Holidays', icon: 'party-popper' }, { id: 'rush', name: 'Rush', icon: 'flame' }]} />
          <Choice label="In rows" wide columns={3} value={many()} onChange={setMany} options={['Hat', 'Scarf', 'Crown', 'Horns', 'Bow'].map((name) => ({ id: name, name }))} />
          <Toggle label="Music" on={on()} onChange={setOn} /><Toggle label="Off" on={false} disabled onChange={() => {}} />
        </div>
        <div class="ui-page-cols">
          <Slider label="Music" value={volume()} min={0} max={1} step={0.05} muted={!on()} text={(v) => `${Math.round(v * 100)} %`} onChange={setVolume} />
          <TextField label="Username" value={name()} max={20} onInput={setName} error={name().length < 3 ? 'At least 3 letters' : undefined} />
          <TextField label="Several lines" lines={3} value="" placeholder="What happened?" onInput={() => {}} />
          <TextField label="Search" hideLabel icon="search" type="search" placeholder="Search a player" value="" onInput={() => {}} />
        </div>
      </>
    );
  } },
  { name: 'UsernameField', view: () => <div class="ui-page-cols"><Card label="Username"><b>In a card, its cross in the corner</b><br /><br /><UsernameField start="Pim" onClose={() => {}} /></Card></div> },
  { name: 'RangeBar', view: () => {
    const [tiers, setTiers] = createSignal<Range>([1, 3]);
    const [sizes, setSizes] = createSignal<Range>([2, 2]);
    return (
      <div class="ui-page-cols">
        <RangeBar label="Difficulty" fromLabel="Easiest new level" toLabel="Hardest new level" value={tiers()} onChange={setTiers}
          stops={['Easy', 'Medium', 'Hard', 'Expert', 'Master'].map((name, i) => ({ name, colour: `var(--ui-tier-${i + 1})` }))} />
        <RangeBar label="Size" fromLabel="Smallest" toLabel="Largest" value={sizes()} onChange={setSizes} stops={['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Giant'].map((name) => ({ name }))} />
      </div>
    );
  } },
  { name: 'Menu, Drawer', view: () => {
    const [menu, setMenu] = createSignal<HTMLElement | null>(null);
    const [drawer, setDrawer] = createSignal(false);
    const More = (p: { label: string }) => <Button icon="menu" shape="round" label={p.label} popup="menu" sfx="open" onClick={(e) => setMenu(menu() ? null : (e.currentTarget as HTMLElement))} />;
    return (
      <div class="ui-page-row">
        <More label="More" />
        <Button onClick={() => setDrawer(true)} popup="dialog" sfx="open">Open the drawer</Button>
        <Show when={menu()}>{(anchor) => (
          <Menu anchor={anchor()} label="More" onClose={() => setMenu(null)}>
            <MenuItem icon="medal">Achievements</MenuItem><MenuItem icon="podium" hint="12th">Leaderboard</MenuItem><MenuItem icon="settings" checked>Chosen</MenuItem>
            <MenuLine /><MenuItem icon="trash-2" red>Delete</MenuItem><MenuItem icon="lock" disabled>Not now</MenuItem>
          </Menu>
        )}</Show>
        <Show when={drawer()}>
          <Drawer label="Tools" onClose={() => setDrawer(false)}>
            <div class="ui-page-row"><Button shape="tile" icon="lightbulb">Tip</Button><Button shape="tile" icon="question">Help</Button><More label="More in here" /></div>
            <p>A drag down, a tap beside it or Escape closes it. With the menu open, Escape closes the menu first.</p>
          </Drawer>
        </Show>
      </div>
    );
  } },
  { name: 'GamePicker (in a page: /dev/ui?picker=24)', view: () => <div class="ui-page-row"><PickExample games={5} /><PickExample games={24} /></div> },
  { name: 'GameArt', view: () => (
    <div class="ui-page-row">
      <For each={homeGames(6).slice(4)}>{(g) => <><span class="ui-page-art"><GameArt game={g.game} shape="icon" /></span><span class="ui-page-art ui-page-art-wide"><GameArt game={g.game} shape="cover" /></span></>}</For>
    </div>
  ) },
  { name: 'GameTile, GameIcon (the whole page: /dev/ui?home=24)', view: () => (
    <>
      <div class="ui-page-row"><For each={homeGames(11).filter((_, i) => i < 5 || i > 8)}>{(g) => <div class="ui-page-tile"><GameTile game={g} /></div>}</For></div>
      <div class="ui-page-row"><For each={homeGames(11).filter((_, i) => i < 5 || i > 8)}>{(g) => <div class="ui-page-icon"><GameIcon game={g} /></div>}</For></div>
    </>
  ) },
  { name: 'Home’s games, 24 of them', view: () => { const games = homeGames(24); return <Games favorites={games.slice(1, 5)} more={games.slice(5)} hidden={2} small={layout() === 'phone' || layout() === 'phone-side'} onEdit={() => {}} />; } },
  { name: 'Dialog, Question', view: () => {
    const [open, setOpen] = createSignal<'' | 'plain' | 'full' | 'won'>('');
    const [answer, setAnswer] = createSignal('');
    return (
      <div class="ui-page-row">
        <Button onClick={() => setOpen('plain')} sfx="open">With a cross</Button>
        <Button onClick={() => setOpen('full')} sfx="open">Whole screen, long</Button>
        <Button onClick={() => setOpen('won')} sfx="open">Only its buttons</Button>
        <Button onClick={() => void ask({ title: 'Start over?', text: 'You have made 48 moves.', yes: 'Start over', no: 'Keep playing', yesIcon: 'rotate-ccw' }).then((y) => setAnswer(String(y)))}>Ask</Button>
        <Button onClick={() => { for (const n of ['Delete “Warehouse”?', 'And “Harbour”?']) void ask({ title: n, text: 'Others who have its link lose it too.', yes: 'Delete for good', no: 'Keep it', yesIcon: 'trash-2', noIcon: 'x', danger: true, picture: <Stars n={1} size={40} /> }).then((y) => setAnswer(String(y))); }}>Two in a row</Button>
        <span>{answer()}</span>
        <Show when={open() === 'plain'}><Dialog label="New" title="Something new" onClose={() => setOpen('')} actions={<Button kind="gold" onClick={() => setOpen('')}>Fine</Button>}>A dialog that can be closed.</Dialog></Show>
        <Show when={open() === 'full'}><Dialog label="Help" title="How to play" full text="start" width={640} onClose={() => setOpen('')}><For each={Array.from({ length: 30 }, (_, i) => i)}>{(i) => <p>Line {i + 1} of a long text that scrolls while the title stays.</p>}</For></Dialog></Show>
        <Show when={open() === 'won'}><Dialog label="Solved" title="Solved!" picture={<Stars n={3} size={56} />} actions={<><Button icon="rotate-ccw" onClick={() => setOpen('')}>Again</Button><Button kind="gold" icon="play" onClick={() => setOpen('')}>Next level</Button></>}>48 moves in 1:23</Dialog></Show>
        <QuestionHost />
      </div>
    );
  } },
  { name: 'HelpBook, MuchNew, BetaNotice', view: () => {
    const [open, setOpen] = createSignal<'' | 'help' | 'new' | 'much' | 'beta'>('');
    const [on, setOn] = createSignal(false);
    const close = () => setOpen('');
    const how: HelpGroup = { id: 'how', label: 'How to play', topics: [
      { id: 'basics', label: 'Basics', cards: ['Push every box onto a target.', 'Only one box at a time.'].map((text, i) => ({ scene: () => <div style={{ position: 'relative', padding: '20px 80px' }}><Pim size={120} /><Show when={i}><span class="ui-help-no"><Icon name="x" /></span></Show></div>, body: () => <p>{text}</p> })) },
      { id: 'controls', label: 'Controls', cards: [{ body: () => <><p>A card without a scene.</p><HelpSwitch label="Left-handed" on={on()} onChange={setOn} /></> }] },
    ] };
    const tech: HelpGroup = { id: 'tech', label: 'Solving techniques', short: 'Techniques', more: '3 more techniques come with later levels.', topics: [1, 2, 3, 4, 5].map((tier) => ({
      id: `t${tier}`, label: `Technique ${tier}`, tier, note: 'From Easy on', cards: ['It has all its honey', 'It needs every cap'].map((title) => ({
        title, scene: () => <Pim size={120} mood="happy" />, steps: ['The 1 counts one honey around it, and that one is found already.', 'So the others are empty.'], about: () => <p>Start where one clue says it all.</p>,
      })),
    })) };
    return (
      <div class="ui-page-row">
        <Button onClick={() => setOpen('help')} sfx="open">Help</Button>
        <Button onClick={() => setOpen('new')} sfx="open">Opened by itself</Button>
        <Button onClick={() => setOpen('much')} sfx="open">Much is new</Button>
        <Button onClick={() => setOpen('beta')} sfx="open">In beta</Button>
        <Show when={open() === 'help'}><HelpBook title="Help" groups={[how, tech]} contents closable doneLabel="Got it" onClose={close} /></Show>
        <Show when={open() === 'new'}><HelpBook title="Something new" groups={[{ ...how, topics: [how.topics[0]] }]} doneLabel="Let's go" onClose={close} /></Show>
        <Show when={open() === 'much'}><MuchNew much={{ what: '3 kinds of clue and 2 solving techniques', leave: close }} onStay={close} /></Show>
        <Show when={open() === 'beta'}><BetaDialog game="Jewels" onClose={close} /></Show>
      </div>
    );
  } },
  { name: 'Bubble', view: () => (
    <div class="ui-page-row">
      <Bubble icon="lightbulb" kind="tip" at={40} onClose={() => {}}>Push the box to the right wall first.</Bubble>
      <Bubble icon="alert" kind="bad" at={280} point="up" actions={[{ name: 'Undo', icon: 'undo-2', kind: 'gold', onClick: () => {} }]} onClose={() => {}}>This box can no longer reach a target.</Bubble>
      <Bubble flow icon="lightbulb" kind="help" actions={[{ name: 'How it works', onClick: () => {} }, { name: 'Understood', kind: 'gold', onClick: () => {} }]}><b>Its icon in the text:</b> a longer text in a narrow bubble runs on below it.</Bubble>
      <Bubble icon="info" at={28} point="left" onClose={() => {}}>No more tips for this level.</Bubble>
    </div>
  ) },
  { name: 'Something earned, What’s new, VolumeRow', view: () => {
    const [news, setNews] = createSignal<News[]>([]);
    const both = (en: string, de: string) => ({ en, de });
    const noted: News = {
      ...NEWS[0], id: 'example', image: '/covers/bubbles.webp', title: both('With a line for some players', 'Mit einer Zeile für manche'), option: undefined, sound: undefined, scene: undefined,
      note: { lead: both('Zen has moved.', 'Zen ist umgezogen.'), text: both('You find it in Bubbles, under Endless.', 'Du findest es in Bubbles, unter Endlos.'), when: () => true },
    };
    const earned = (medal: 'bronze' | 'silver' | 'gold') => achievements.push({
      def: { id: 'example', game: 'crates', group: '', icon: 'trophy', title: () => 'Perfectionist', text: (n: number) => `Earn the Optimal badge on ${n} levels of Medium or harder.`, tiers: [{ goal: 100, medal }] }, tier: 0,
    });
    return (
      <div class="ui-page-row">
        <For each={['bronze', 'silver', 'gold'] as const}>{(m) => <Button sfx="none" onClick={() => earned(m)}>{m}</Button>}</For>
        <Button sfx="none" onClick={() => achievements.push({ notice: { icon: 'shirt', kicker: 'New in your wardrobe', title: 'Santa hat', text: 'Wear it any day.', href: '/settings' } })}>A notice</Button>
        <Button popup="dialog" sfx="open" onClick={() => setNews([noted, ...NEWS])}>What’s new</Button>
        <Button popup="dialog" sfx="open" onClick={() => setNews([NEWS[0]])}>Only one</Button>
        <Show when={news().length}><NewsDialog news={news()} onClose={() => setNews([])} onGo={() => {}} /></Show>
        <Card><VolumeRow channel="sfx" icon="volume-2" label="Sound effects" /></Card>
      </div>
    );
  } },
  { name: 'Pim', view: () => (
    <div class="ui-page-row">
      <For each={['idle', 'happy', 'shocked', 'looking'] as const}>{(m) => <Pim mood={m} size={96} />}</For>
      <Pim size={96} motion="bob" outfit={null} /><Pim size={96} outfit="witch" mood="happy" />
    </div>
  ) },
  { name: 'Avatar', view: () => <div class="ui-page-row"><For each={['Lena', 'Aylin', 'jonas', 'Ömer', '7of9', 'Robin']}>{(n) => <Avatar name={n} />}</For><Avatar name="Lena" size={60} /></div> },
  { name: 'Message', view: () => (
    <>
      <Message status icon="sparkles" title="A new version is ready" text="Updating takes a second." cross="Later" onClose={() => {}}>
        <div class="ui-msg-go"><Button kind="gold" icon="rotate-ccw" onClick={() => {}}>Update now</Button></div>
      </Message>
      <br /><Message status icon="alert" look="bad" title="Signing in did not work" text="Nothing is lost. Try again in a moment." cross="Close" onClose={() => {}} />
    </>
  ) },
  { name: 'StateCard, Loading', view: () => {
    const [busy, setBusy] = createSignal(true);
    return (
      <>
        <div class="ui-page-cols">
          <StateCard mood="shocked" failed title="The levels didn’t load" action={{ name: 'Try again', icon: 'rotate-ccw', onClick: () => {} }} />
          <StateCard mood="happy" title="No levels of your own yet" text="Build one, try it, share it." action={{ name: 'Open the editor', icon: 'hammer', href: '/crates/editor' }} />
          <StateCard mood="looking" title="No level fits this filter" action={{ name: 'Show all', kind: 'raised', onClick: () => {} }} />
          <Card label="Loading"><Loading when={busy()} label="Loading the levels" shapes={<div class="ui-page-stack"><Skeleton height={22} width="60%" /><Skeleton height={44} /><Skeleton height={44} round /></div>}>It is here.</Loading></Card>
          <PimLoading label="Loading the level …" />
        </div>
        <br /><StateCard large mood="shocked" failed title="This level didn’t load" text="There may be no connection right now. Try again in a moment." action={{ name: 'Try again', icon: 'rotate-ccw', onClick: () => {} }} />
        <br /><OfflineLine text="Today’s challenge waits for it." onRetry={() => setBusy(!busy())} />
      </>
    );
  } },
  { name: 'PageFrame, BackButton', view: () => <div class="ui-page-row"><BackButton href="/" label="Games" /><Button href="/dev/ui?page=1">A whole page in the frame</Button><Button href="/dev/ui?play=1">A play area</Button></div> },
  { name: 'HolidayEdge', view: () => (
    <div class="ui-page-holidays">
      <div class="ui-page-lights"><HolidayTop on="christmas" /></div>
      <For each={HOLIDAYS}>{(h) => <><Card lit label={h} edge={<HolidayEdge on={h} />}><b>Next up</b><br />Level 60</Card><div data-holiday={h}><Card href="/dev/ui" class="ui-holiday-card">{HOLIDAY_ICON[h]} {h}</Card></div></>}</For>
    </div>
  ) },
  { name: 'Level editor: EditFrame, ToolSheet (whole: /dev/ui?edit)', view: () => <EditParts /> },
  { name: 'Overview: LevelCard, TodayCard, LevelTile, LevelFilter (whole: /dev/ui?hub)', view: () => <HubParts /> },
  { name: 'AppPage over a level', view: () => {
    const [over, setOver] = createSignal(false), [tab, setTab] = createSignal('one');
    return <><Button sfx="open" onClick={() => setOver(true)}>Open</Button>
      <Show when={over()}><AppPage page="settings" tab={tab()} onTab={setTab} over={() => setOver(false)} tabs={[{ id: 'one', name: 'One', icon: 'settings' }, { id: 'two', name: 'Two', icon: 'shirt' }]}><Card>Its content: {tab()}</Card></AppPage></Show></>;
  } },
  { name: 'BoardCard', view: () => (
    <div class="ui-page-cols">
      <BoardCard of={boardOf('ok', ['Lena', 'Mika', 'A name of the greatest length'])} name="Rush" places={3} empty="" />
      <BoardCard of={boardOf('ok', [])} name="Rush" places={3} empty="Play a run and take the top step." />
      <BoardCard of={boardOf('failed', [])} name="Rush" places={3} empty="" />
    </div>
  ) },
  { name: 'ModeView', view: () => {
    const rules = ['gem', 'clock', 'zap'].map((icon) => ({ icon, title: 'A short rule', text: 'What it means, in a sentence or two.' }));
    const view = modeView({ game: 'jewels', id: 'rush', name: 'Rush', icon: 'zap', tone: 'rush', label: 'Your best', value: () => '12,340', line: () => 'A line about the mode', empty: '', rules });
    return <>{view.aside?.()}{view.main()}</>;
  } },
  { name: 'Endless', view: () => {
    const [options, setOptions] = createSignal<EndlessOptions>({ ...ENDLESS_START, off: ['ice'] }), [range, setRange] = createSignal<TierRange>([2, 6]);
    const list = [3, 2, 1].map((n) => ({ id: String(n), n }));
    const view = endlessView('Endless', {
      store: { options, setOptions, range, setRange, start: ENDLESS_START, list: () => list, random: () => null, generate: () => ({ promise: new Promise<null>(() => {}), cancel: () => {} }) },
      tiers: ['Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'], options: ENDLESS_OPTIONS, hint: ([, to]) => (to > 5 ? 'Extreme uses all of them, whatever is chosen.' : undefined),
    });
    const game = { path: '/dev/ui', badges: { first: 'Flawless', second: 'Optimal', notFirst: 'Not flawless yet', whyFirst: 'solved, but with an undo', notSecond: 'Not optimal yet', whySecond: 'solved, but not in the fewest moves', goSecond: '' }, result: (l: AnyLevel) => (l.n === 1 ? { stars: 3, first: true } : null), tier: (l: AnyLevel) => ({ tier: l.n, name: 'Easy' }) } as unknown as HubGame;
    const hub: Hub = { game, filters: createLevelFilters<AnyLevel>((_goal, l) => l.n !== 1), go: () => {}, returned: true };
    const made = view.make(hub);
    return <div class="ui-page-cols"><div class="ui-page-stack">{made.aside!()}</div><div>{made.main()}</div></div>;
  } },
  { name: 'FeatureChoice', view: () => {
    const [value, setValue] = createSignal<EndlessOptions>({ ...ENDLESS_START, off: ['ice'] });
    const set = (x: Partial<EndlessOptions>) => setValue({ ...value(), ...x });
    return <div class="ui-features ui-page-stack"><FeatureWay of={ENDLESS_OPTIONS.features} value={value()} onChange={set} hint="What the difficulty means for it" /><FeatureTiles of={ENDLESS_OPTIONS.features} value={value()} onChange={set} pictures={ENDLESS_OPTIONS.pictures()} /></div>;
  } },
  { name: 'OptionsDialog, MakeLevel', view: () => {
    const [open, setOpen] = createSignal<'options' | 'making' | 'failed' | null>(null);
    const [value, setValue] = createSignal(ENDLESS_START);
    return (
      <div class="ui-page-row">
        <Button onClick={() => setOpen('options')}>Options</Button><Button onClick={() => setOpen('making')}>A level is being made</Button><Button onClick={() => setOpen('failed')}>None found</Button>
        <Show when={open() === 'options'}><OptionsDialog of={ENDLESS_OPTIONS} value={value()} start={ENDLESS_START} onSave={(o) => { setValue(o); setOpen(null); }} onClose={() => setOpen(null)} /></Show>
        <Show when={open() === 'making'}><MakeLevel make={() => ({ promise: new Promise<null>(() => {}), cancel: () => {} })} onDone={() => {}} onOptions={() => setOpen('options')} onClose={() => setOpen(null)} /></Show>
        <Show when={open() === 'failed'}><MakeLevel make={() => ({ promise: Promise.resolve(null), cancel: () => {} })} onDone={() => {}} onOptions={() => setOpen('options')} onClose={() => setOpen(null)} /></Show>
      </div>
    );
  } },
  { name: 'SeasonCard, HolidayBoard, Holidays', view: () => {
    const [h, setH] = createSignal<HolidayId>('christmas');
    const view = holidaysView('Holidays', exampleHolidays).make({ game: exampleGame } as Hub);
    return (
      <>
        <div class="ui-page-cols">
          <SeasonCard icon="🎄" holiday="christmas" title="Advent calendar" text="Door 23 is open · 18 of 24 solved" href="/dev/ui" />
          <SeasonCard icon="🎃" title="Halloween 2026" text="24 of 24 solved" done chosen={false} />
          <SeasonCard icon="🐣" holiday="easter" title="Easter 2026" text="17 of 24 solved" chosen />
        </div>
        <br /><Choice label="Holiday" columns={4} options={HOLIDAYS.map((id) => ({ id, name: id }))} value={h()} onChange={setH} /><br />
        <HolidayBoard set={exampleSet(h())} game={exampleGame} holidays={exampleHolidays} today={EXAMPLE_DAY} />
        <br /><div class="ui-page-cols"><div class="ui-page-stack">{view.aside?.()}</div><div>{view.main()}</div></div>
      </>
    );
  } },
  { name: 'Workshop, ShelfCard (whole: /dev/ui?hub#workshop)', view: () => <ShelfParts /> },
  { name: 'Day', view: () => <div class="ui-page-cols"><CrateWeek days={WEEK} /><BubbleWeek days={WEEK} /><CombWeek days={WEEK} /><JewelWeek days={WEEK} /><EscapeWeek days={WEEK} /><MarblesWeek days={WEEK} /></div> },
  { name: 'WeekPicker', view: () => {
    const [week, setWeek] = createSignal('2026-12-21');
    return <WeekPicker weeks={[{ monday: '2026-12-21', solved: 2, onTime: 2 }, { monday: '2026-12-14', solved: 7, onTime: 5 }, { monday: '2026-12-07', solved: 7, onTime: 7 }]} value={week()} year="2026" onPick={setWeek} />;
  } },
  { name: 'Players', view: () => (
    <div class="ui-page-cols">
      <PlayersCard players={players()} words={WORDS} solved={false} days={5} onRetry={() => {}} />
      <PlayersCard players={players()} words={WORDS} solved days={6} onRetry={() => {}} />
      <PlayersCard players={players(true)} words={WORDS} solved={false} days={0} onRetry={() => {}} />
    </div>
  ) },
  { name: 'Daily', view: () => {
    const view = dailyView('Daily', () => EXAMPLE).make(EXAMPLE_HUB);
    return <div class="ui-page-cols"><div class="ui-page-stack">{view.aside?.()}</div>{view.main()}</div>;
  } },
];

/** A whole page in the frame: /dev/ui?page */
function Example() {
  const [tab, setTab] = createSignal('levels');
  const names = detectLang() === 'de' ? ['Level', 'Heraus\u00ADforderungen', 'Endlos', 'Werkstatt'] : ['Levels', 'Challenges', 'Endless', 'Workshop'];
  return (
    <PageFrame title="Crates" mark="Beta" back={{ href: '/', label: detectLang() === 'de' ? 'Spiele' : 'Games' }} tab={tab()} onTab={setTab}
      tabs={['levels', 'challenges', 'endless', 'workshop'].map((id, i) => ({ id, name: names[i], icon: ['layout-grid', 'trophy', 'infinity', 'hammer'][i], dot: i === 1 ? 'Today’s challenge is waiting' : undefined }))}
      more={[{ icon: 'question', name: 'Help', onClick: () => {} }, { icon: 'settings', name: 'Settings', href: '/settings' }, { icon: 'medal', name: 'Achievements', href: '/achievements' }, { icon: 'podium', name: 'Leaderboard', href: '/leaderboard' }]}
      aside={<><Card label="Next up" lit edge={<HolidayEdge />}><b>Next up</b><br />Level 60<br /><br /><Button kind="gold" icon="play">Play</Button></Card><Card href="/crates" label="Today">Today’s challenge</Card></>}>
      <Show when={tab() === 'levels'} fallback={<StateCard mood="looking" title="Nothing here in this example" />}>
        <div class="ui-page-tiles"><For each={Array.from({ length: 200 }, (_, i) => i + 1)}>{(n) => <Button shape="tile">{n}</Button>}</For></div>
      </Show>
    </PageFrame>
  );
}

/** A page with a picker in place of the tabs, and a second button beside it: /dev/ui?picker=5, ?picker=24, with &over as over a level */
function PickerPage(props: { games: number; over: boolean }) {
  const [over, setOver] = createSignal(props.over);
  return (
    <AppPage page="leaderboard" over={over() ? () => setOver(false) : undefined}
      picker={<><PickExample games={props.games} /><Button class="ui-picker-button" popup="dialog" sfx="open"><FitLine text="Levels" cut /><Icon name="chevron-down" class="ui-i ui-picker-more" /></Button></>}>
      <For each={Array.from({ length: 20 }, (_, i) => i + 1)}>{(n) => <Card>Card {n}</Card>}</For>
    </AppPage>
  );
}

/** Home with made-up games: /dev/ui?home=5, ?home=24, with &wait (the shapes), &solved (all of today's), &edit (its stars and eyes count and are saved) */
function HomeExample(props: { games: number; wait: boolean; solved: boolean; edit: boolean }) {
  const games = homeGames(props.games, props.solved), few = props.games < 9, small = () => layout() === 'phone' || layout() === 'phone-side';
  return (
    <PageFrame class="home-page" title="Games" icon="gamepad-2" corner={<Button icon="settings" href="/settings" label="Settings" shape="round" />}>
      <Show when={!props.edit} fallback={<EditGames games={games.map((g) => g.game)} small={small()} focus={false} onDone={() => {}} />}>
        <HomeContent favorites={few ? [] : games.slice(1, 5)} more={few ? games : [games[0], ...games.slice(5)]} hidden={few ? 0 : 2} today={todayOf(games)} carry={carryOn(games, {}, 3)} settled={!props.wait} onEdit={() => {}} />
      </Show>
    </PageFrame>
  );
}

export default function UiPage() {
  const [query] = useSearchParams();
  if (query.home !== undefined) return <HomeExample games={Number(query.home) || 24} wait={query.wait !== undefined} solved={query.solved !== undefined} edit={query.edit !== undefined} />;
  if (query.picker !== undefined) return <PickerPage games={Number(query.picker) || 24} over={query.over !== undefined} />;
  return <Show when={query.hub === undefined} fallback={<HubExample />}><Show when={query.play === undefined} fallback={<PlayExample />}><Show when={query.edit === undefined} fallback={<EditExample />}><Show when={query.page === undefined} fallback={<Example />}><Parts /></Show></Show></Show></Show>;
}

function Parts() {
  return (
    <main class="ui-page-parts">
      <h1>The shared parts</h1>
      <div class="ui-page-row">
        <Button icon="sun-moon" onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>{theme() === 'light' ? 'Dark' : 'Light'}</Button>
        <Button onClick={() => setLang(detectLang() === 'de' ? 'en' : 'de')}>{detectLang() === 'de' ? 'English' : 'Deutsch'}</Button>
        <span>{layout()}</span>
      </div>
      <For each={SECTIONS}>{(s) => <section id={s.name}><h2>{s.name}</h2>{s.view()}</section>}</For>
    </main>
  );
}
