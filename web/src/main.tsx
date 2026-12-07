import { render } from 'solid-js/web';
import { App } from './App';
import { watchForUpdates } from './sokoban/state/levels';

render(() => <App />, document.getElementById('app')!);
watchForUpdates();
// asks the browser not to drop the saved progress and levels when space gets short
void navigator.storage?.persist?.();
