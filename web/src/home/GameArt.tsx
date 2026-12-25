// The picture that stands for a game: its icon (square, the same in both themes) or its cover (16:9, one for each theme).
// A game without one shows its line icon on its own colour. It fills the box it is put in; the box rounds the corners.
import { Show } from 'solid-js';
import type { Game } from '../shared/games';
import { Icon } from '../shared/Icon';
import { theme } from '../shared/theme';
import { gameColour } from './signs';
import '../shared/ui/base.css';
import './home.css';

export function GameArt(props: { game: Game; shape: 'icon' | 'cover' }) {
  const src = () => (props.shape === 'icon' ? props.game.picture : theme() === 'light' ? props.game.coverLight ?? props.game.cover : props.game.cover);
  return (
    <span class="home-art" data-shape={props.shape} style={{ '--game': gameColour(props.game) }}>
      <Show when={src()} fallback={<Icon name={props.game.icon ?? 'gamepad-2'} class="ui-i" />}>{(url) => <img src={url()} alt="" draggable={false} />}</Show>
    </span>
  );
}
