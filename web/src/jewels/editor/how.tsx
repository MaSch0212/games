// How the Jewels editor works, for the shared cards (shared/edit/HowTo.tsx): placing jewels along a row, what a second
// tap does, and where the goals are. The first two scenes loop; with reduced motion they stand still.
import { For } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { Icon } from '../../shared/Icon';
import { playLayout } from '../../shared/layout';
import { touchScreen } from '../../shared/prefs';
import { cellPicture, icePicture } from '../game/pictures';
import { t } from '../i18n';
import { Any } from './ToolPic';
import './how.css';

const Picture = (props: { cell: string }) => <img src={cellPicture(props.cell) || undefined} alt="" />;

const Paint = () => (
  <div class="jewels-how-paint">
    <div><For each={[0, 1, 2, 3, 4]}>{() => <Any />}</For></div>
    <div><For each={['a', 'a', 'a', 'a', 'a']}>{(c) => <Picture cell={`${c}.`} />}</For></div>
    <i class="jewels-how-finger" />
  </div>
);
const Again = () => (
  <div class="jewels-how-again">
    <For each={[['S1', 'S2', 'S3'], ['bx', 'by', 'by']]}>{(cells) => <div><For each={cells}>{(c) => <Picture cell={c} />}</For></div>}</For>
    <i class="jewels-how-finger" />
  </div>
);
const Goals = () => (
  <div class="jewels-how-goals"><Icon name="trophy" class="ui-i" /><Picture cell="a." /><img src={icePicture() || undefined} alt="" /><Picture cell="K." /></div>
);

export const howCards = (): HowCard[] => {
  const by = touchScreen() ? 'touch' : 'mouse', beside = playLayout() === 'tablet-side' || playLayout() === 'desktop';
  return [
    { scene: () => <Paint />, text: t(`editHow.paint.${by}`) },
    { scene: () => <Again />, text: t(`editHow.more.${by}`) },
    { scene: () => <Goals />, text: t(`editHow.goals.${beside ? 'side' : 'menu'}`) },
  ];
};
