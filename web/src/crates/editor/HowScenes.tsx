// The cards of How the editor works: a finger or the mouse draws a wall, two fingers or the wheel bring the room closer. They stand still with reduced motion.
import { For } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { touchScreen } from '../../shared/prefs';
import { t } from '../i18n';
import { levelPicture, tileSwatches } from './pictures';
import { TILES } from './tiles';

const Tile = (props: { of: string }) => <img src={tileSwatches(TILES).get(props.of)} alt="" />;
const SIX = [0, 1, 2, 3, 4, 5];

/** The mouse's pointer, its tip on the spot; `wheel`: a mouse beside it whose wheel turns. */
const Cursor = (props: { class: string; wheel?: boolean }) => (
  <span class={`crates-how-cursor ${props.class}`}>
    <svg viewBox="0 0 16 22"><path d="M1,1 L1,17 L5,13.5 L8,20.5 L11,19 L8,12.3 L13.5,12.3 Z" /></svg>
    {props.wheel && <span class="crates-how-wheel"><i /></span>}
  </span>
);

const DrawScene = (props: { mouse: boolean }) => (
  <div class="crates-how-row">
    <For each={SIX}>{() => <Tile of=" " />}</For>
    <div class="crates-how-drawn"><For each={SIX.slice(0, 4)}>{() => <Tile of="#" />}</For></div>
    {props.mouse ? <Cursor class="crates-how-draws" /> : <i class="crates-how-finger crates-how-draws" />}
  </div>
);

const ROOM = ['########', '#  #  .#', '# $~~  #', '#@ ~~A #', '#   #a #', '########'];
const ZoomScene = (props: { mouse: boolean }) => (
  <div class="crates-how-zoom">
    <img src={levelPicture(ROOM, 210, 150, true)} alt="" />
    {props.mouse ? <Cursor class="crates-how-middle" wheel /> : <><i class="crates-how-finger crates-how-out" /><i class="crates-how-finger crates-how-out crates-how-other" /></>}
  </div>
);

export const howCards = (): HowCard[] => {
  const mouse = !touchScreen(), by = mouse ? '.mouse' : '';
  return [{ scene: () => <DrawScene mouse={mouse} />, text: t(`how.draw${by}`) }, { scene: () => <ZoomScene mouse={mouse} />, text: t(`how.zoom${by}`) }];
};
