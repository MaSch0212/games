// The scenes of How the editor works: a finger draws a wall, two fingers bring the room closer. They stand still with reduced motion.
import { For } from 'solid-js';
import { levelPicture, tileSwatches } from './pictures';
import { TILES } from './tiles';

const Tile = (props: { of: string }) => <img src={tileSwatches(TILES).get(props.of)} alt="" />;
const SIX = [0, 1, 2, 3, 4, 5];

export const DrawScene = () => (
  <div class="crates-how-row">
    <For each={SIX}>{() => <Tile of=" " />}</For>
    <div class="crates-how-drawn"><For each={SIX.slice(0, 4)}>{() => <Tile of="#" />}</For></div>
    <i class="crates-how-finger crates-how-draws" />
  </div>
);

const ROOM = ['########', '#  #  .#', '# $~~  #', '#@ ~~A #', '#   #a #', '########'];
export const ZoomScene = () => (
  <div class="crates-how-zoom">
    <img src={levelPicture(ROOM, 210, 150)} alt="" />
    <i class="crates-how-finger crates-how-out" /><i class="crates-how-finger crates-how-out crates-how-other" />
  </div>
);
