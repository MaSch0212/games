import { Navigate, Route, Router } from '@solidjs/router';
import { HomePage } from './home/HomePage';
import { HubPage } from './sokoban/hub/HubPage';
import './styles/shared.css';
import './styles/game.css';
import './styles/hub.css';
import './styles/home.css';

export function App() {
  return (
    <Router>
      <Route path="/" component={HomePage} />
      <Route path="/sokoban" component={HubPage} />
      <Route path="*" component={() => <Navigate href="/" />} />
    </Router>
  );
}
