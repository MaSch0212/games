// How Bubbles' editor works, for the shared cards (shared/edit/HowTo.tsx): bubbles placed along a row, and a tall level
// that scrolls. Two little scenes that loop; with reduced motion they stand still.
import { For } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { touchScreen } from '../../shared/prefs';
import { theme } from '../../shared/theme';
import { t } from '../i18n';
import { toolPictures } from './tools';
import './how.css';

const bubble = (c: number) => toolPictures(c, theme()).bubble || undefined;

const Paint = () => (
  <div class="bubbles-how-paint">
    <div><For each={[0, 1, 2, 3, 4]}>{() => <img src={bubble(1)} alt="" />}</For></div>
    <i class="bubbles-how-finger" />
  </div>
);

const Scroll = () => (
  <div class="bubbles-how-scroll">
    <div class="bubbles-how-rows">
      <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>{(r) => <div><For each={[0, 1, 2, 3, 4, 5]}>{(c) => <img src={bubble(((r + c) % 6) + 1)} classList={{ 'bubbles-how-gap': (r * 2 + c) % 3 > 0 }} alt="" />}</For></div>}</For>
    </div>
    <i class="bubbles-how-finger" />{touchScreen() && <i class="bubbles-how-finger" />}
  </div>
);

export const howCards = (): HowCard[] => {
  const by = touchScreen() ? 'touch' : 'mouse';
  return [{ scene: () => <Paint />, text: t(`how.paint.${by}`) }, { scene: () => <Scroll />, text: t(`how.scroll.${by}`) }];
};
