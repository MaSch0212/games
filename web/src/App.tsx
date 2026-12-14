import { Navigate, Route, Router } from '@solidjs/router';
import { HomePage } from './home/HomePage';
import { GamePage } from './sokoban/game/GamePage';
import { SettingsPage } from './settings/SettingsPage';
import { LeaderboardPage } from './leaderboard/LeaderboardPage';
import { HubPage } from './sokoban/hub/HubPage';
import { EditorPage } from './sokoban/editor/EditorPage';
import { BenchPage } from './sokoban/bench/BenchPage';
import { SolverBenchPage } from './sokoban/bench/SolverBenchPage';
import './styles/shared.css';
import './styles/game.css';
import './styles/hub.css';
import './styles/home.css';
import './styles/settings.css';
import './styles/editor.css';
import './styles/leaderboard.css';
import './styles/light.css';

export function App() {
  return (
    <Router>
      <Route path="/" component={HomePage} />
      <Route path="/settings" component={SettingsPage} />
      <Route path="/leaderboard" component={LeaderboardPage} />
      <Route path="/sokoban" component={HubPage} />
      <Route path={['/sokoban/level/:n', '/sokoban/endless/:id', '/sokoban/lab/:id', '/sokoban/mine/:id', '/sokoban/shared/:id']} component={GamePage} />
      <Route path="/sokoban/editor/:id?" component={EditorPage} />
      <Route path="/sokoban/bench" component={BenchPage} />
      <Route path="/sokoban/bench/solver" component={SolverBenchPage} />
      <Route path="*" component={() => <Navigate href="/" />} />
    </Router>
  );
}
