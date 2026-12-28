import { Navigate, Route, Router, useLocation } from '@solidjs/router';
import { lazy } from 'solid-js';
import { HomePage } from './home/HomePage';
import { BetaNotice } from './shared/BetaNotice';
import { BackCloses } from './shared/back';
import { WatchPlayed } from './shared/last-played';
import { WatchWon } from './shared/play/won-level';
import { WhatsNew } from './shared/WhatsNew';
import { SoundSetup } from './shared/SoundSetup';
import { FeedbackHost } from './shared/FeedbackDialog';
import { Festive } from './shared/Festive';
import { QuestionHost } from './shared/ui/Question';
import { GamePage } from './crates/game/GamePage';
import { SettingsPage } from './settings/SettingsPage';
import { LeaderboardPage } from './leaderboard/LeaderboardPage';
import { AchievementsPage } from './achievements/AchievementsPage';
import { AchievementToast } from './achievements/Toast';
import { SignInPopUp } from './shared/account-ui';
import { HubPage } from './crates/ui/HubPage';
import { EditorPage } from './crates/editor/EditorPage';
import { BenchPage } from './crates/bench/BenchPage';
import { SolverBenchPage } from './crates/bench/SolverBenchPage';
import { HubPage as BubblesHubPage } from './bubbles/ui/HubPage';
import { GamePage as BubblesGamePage } from './bubbles/game/GamePage';
import { HolidayGamePage as BubblesHolidayPage } from './bubbles/game/HolidayGamePage';
import { DailyGamePage as BubblesDailyPage } from './bubbles/game/DailyGamePage';
import { EndlessGamePage as BubblesEndlessPage } from './bubbles/game/EndlessGamePage';
import { EditorPage as BubblesEditorPage } from './bubbles/editor/EditorPage';
import { OwnGamePage as BubblesOwnPage, SharedGamePage as BubblesSharedPage } from './bubbles/game/WorkshopGamePage';
import { RushPage as BubblesRushPage, ZenPage as BubblesZenPage } from './bubbles/game/ArcadePage';
import { HubPage as EscapeHubPage } from './escape/ui/HubPage';
import { GamePage as EscapeGamePage } from './escape/game/GamePage';
import { EndlessGamePage as EscapeEndlessGamePage } from './escape/game/EndlessGamePage';
import { DailyGamePage as EscapeDailyGamePage } from './escape/game/DailyGamePage';
import { HolidayGamePage as EscapeHolidayGamePage } from './escape/game/HolidayGamePage';
import { EditorPage as EscapeEditorPage } from './escape/editor/EditorPage';
import { OwnGamePage as EscapeOwnPage, SharedGamePage as EscapeSharedPage } from './escape/game/WorkshopGamePage';
import { HubPage as MarblesHubPage } from './marbles/ui/HubPage';
import { GamePage as MarblesGamePage } from './marbles/game/GamePage';
import { EndlessGamePage as MarblesEndlessGamePage } from './marbles/game/EndlessGamePage';
import { DailyGamePage as MarblesDailyGamePage } from './marbles/game/DailyGamePage';
import { HolidayGamePage as MarblesHolidayGamePage } from './marbles/game/HolidayGamePage';
import { EditorPage as MarblesEditorPage } from './marbles/editor/EditorPage';
import { OwnGamePage as MarblesOwnPage, SharedGamePage as MarblesSharedPage } from './marbles/game/WorkshopGamePage';
import { HubPage as HiveHubPage } from './hive/ui/HubPage';
import { GamePage as HiveGamePage } from './hive/game/GamePage';
import { EndlessGamePage as HiveEndlessGamePage } from './hive/game/EndlessGamePage';
import { DailyGamePage as HiveDailyGamePage } from './hive/game/DailyGamePage';
import { HolidayGamePage as HiveHolidayGamePage } from './hive/game/HolidayGamePage';
import { LegacyGamePage as HiveLegacyGamePage } from './hive/game/LegacyGamePage';
import { EditorPage as HiveEditorPage } from './hive/editor/EditorPage';
import { OwnGamePage as HiveOwnPage, SharedGamePage as HiveSharedPage } from './hive/game/WorkshopGamePage';
import { HubPage as JewelsHubPage } from './jewels/ui/HubPage';
import { GamePage as JewelsGamePage } from './jewels/game/GamePage';
import { DailyGamePage as JewelsDailyPage } from './jewels/game/DailyGamePage';
import { HolidayGamePage as JewelsHolidayPage } from './jewels/game/HolidayGamePage';
import { EndlessGamePage as JewelsEndlessPage } from './jewels/game/EndlessGamePage';
import { EditorPage as JewelsEditorPage } from './jewels/editor/EditorPage';
import { OwnGamePage as JewelsOwnPage, SharedGamePage as JewelsSharedPage } from './jewels/game/WorkshopGamePage';
import { ClassicPage as JewelsClassicPage, DigPage as JewelsDigPage, LanternsPage as JewelsLanternsPage, RushPage as JewelsRushPage, WhirlPage as JewelsWhirlPage, ZenPage as JewelsZenPage } from './jewels/game/ArcadePage';
import './styles/base.css';
import './styles/tokens.css';

// Crates' former addresses (shared links, bookmarks, a saved home screen icon) lead to the same page under /crates,
// with the query and the tab (#endless) kept. The old name stays only in the redirects (also shared/renamed.ts and
// server migration 0017).
const FORMER = '/sokoban';
function FormerAddress() {
  const location = useLocation();
  return <Navigate href={'/crates' + location.pathname.slice(FORMER.length) + location.search + location.hash} />;
}

// for admins only: most players never open it, so it loads on its own
const AdminStatsPage = lazy(() => import('./stats/AdminStatsPage'));
// dev only: every shared part in all its states
const UiPage = import.meta.env.DEV ? lazy(() => import('./shared/dev/UiPage')) : null;
// dev only: every sound and where it is used
const SoundsPage = import.meta.env.DEV ? lazy(() => import('./shared/dev/SoundsPage')) : null;
// dev only: the test pack, 50 generated levels to judge the difficulty by playing (left out of production builds)
const HiveTryPage = import.meta.env.DEV ? lazy(() => import('./hive/dev/TryPage')) : null;
export function App() {
  return (
    <>
      <Festive />
      {/* (the beta notice comes first: a game's page asks at once whether it is still to come) */}
      <Router root={(props) => <><BackCloses /><WatchPlayed /><WatchWon /><BetaNotice />{props.children}<SignInPopUp /><AchievementToast /><SoundSetup /><WhatsNew /><FeedbackHost /><QuestionHost /></>}>
        <Route path="/" component={HomePage} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/leaderboard" component={LeaderboardPage} />
        <Route path="/achievements" component={AchievementsPage} />
        <Route path="/admin/stats" component={AdminStatsPage} />
        <Route path="/crates" component={HubPage} />
        <Route path={['/crates/level/:n', '/crates/endless/:id', '/crates/lab/:id', '/crates/mine/:id', '/crates/shared/:id', '/crates/daily/:date', '/crates/holiday/:id']} component={GamePage} />
        <Route path="/crates/editor/:id?" component={EditorPage} />
        <Route path="/crates/bench" component={BenchPage} />
        <Route path="/crates/bench/solver" component={SolverBenchPage} />
        <Route path={[FORMER, `${FORMER}/*rest`]} component={FormerAddress} />
        <Route path="/bubbles" component={BubblesHubPage} />
        <Route path="/bubbles/level/:n" component={BubblesGamePage} />
        <Route path="/bubbles/holiday/:id" component={BubblesHolidayPage} />
        <Route path="/bubbles/daily/:date" component={BubblesDailyPage} />
        <Route path="/bubbles/endless/:id" component={BubblesEndlessPage} />
        <Route path="/bubbles/editor/:id?" component={BubblesEditorPage} />
        <Route path="/bubbles/mine/:id" component={BubblesOwnPage} />
        <Route path="/bubbles/shared/:id" component={BubblesSharedPage} />
        <Route path="/bubbles/zen" component={BubblesZenPage} />
        <Route path="/bubbles/rush" component={BubblesRushPage} />
        <Route path="/escape" component={EscapeHubPage} />
        <Route path="/escape/level/:n" component={EscapeGamePage} />
        <Route path="/escape/endless/:id" component={EscapeEndlessGamePage} />
        <Route path="/escape/daily/:date" component={EscapeDailyGamePage} />
        <Route path="/escape/holiday/:id" component={EscapeHolidayGamePage} />
        <Route path="/escape/editor/:id?" component={EscapeEditorPage} />
        <Route path="/escape/mine/:id" component={EscapeOwnPage} />
        <Route path="/escape/shared/:id" component={EscapeSharedPage} />
        <Route path="/marbles" component={MarblesHubPage} />
        <Route path="/marbles/level/:n" component={MarblesGamePage} />
        <Route path="/marbles/endless/:id" component={MarblesEndlessGamePage} />
        <Route path="/marbles/daily/:date" component={MarblesDailyGamePage} />
        <Route path="/marbles/holiday/:id" component={MarblesHolidayGamePage} />
        <Route path="/marbles/editor/:id?" component={MarblesEditorPage} />
        <Route path="/marbles/mine/:id" component={MarblesOwnPage} />
        <Route path="/marbles/shared/:id" component={MarblesSharedPage} />
        <Route path="/hive" component={HiveHubPage} />
        <Route path="/hive/level/:n" component={HiveGamePage} />
        <Route path="/hive/endless/:id" component={HiveEndlessGamePage} />
        <Route path="/hive/daily/:date" component={HiveDailyGamePage} />
        <Route path="/hive/holiday/:id" component={HiveHolidayGamePage} />
        <Route path="/hive/legacy/:id" component={HiveLegacyGamePage} />
        <Route path="/hive/editor/:id?" component={HiveEditorPage} />
        <Route path="/hive/mine/:id" component={HiveOwnPage} />
        <Route path="/hive/shared/:id" component={HiveSharedPage} />
        <Route path="/jewels" component={JewelsHubPage} />
        <Route path="/jewels/level/:n" component={JewelsGamePage} />
        <Route path="/jewels/daily/:date" component={JewelsDailyPage} />
        <Route path="/jewels/holiday/:id" component={JewelsHolidayPage} />
        <Route path="/jewels/endless/:id" component={JewelsEndlessPage} />
        <Route path="/jewels/editor/:id?" component={JewelsEditorPage} />
        <Route path="/jewels/mine/:id" component={JewelsOwnPage} />
        <Route path="/jewels/shared/:id" component={JewelsSharedPage} />
        <Route path="/jewels/classic" component={JewelsClassicPage} />
        <Route path="/jewels/zen" component={JewelsZenPage} />
        <Route path="/jewels/dig" component={JewelsDigPage} />
        <Route path="/jewels/rush" component={JewelsRushPage} />
        <Route path="/jewels/whirl" component={JewelsWhirlPage} />
        <Route path="/jewels/lanterns" component={JewelsLanternsPage} />
        {HiveTryPage && <Route path={['/hive/try', '/hive/try/:n']} component={HiveTryPage} />}
        {UiPage && <Route path="/dev/ui" component={UiPage} />}
        {SoundsPage && <Route path="/dev/sounds" component={SoundsPage} />}
        <Route path="*" component={() => <Navigate href="/" />} />
      </Router>
    </>
  );
}
