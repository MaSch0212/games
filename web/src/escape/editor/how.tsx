// How Escape's editor works, for the shared cards (shared/edit/HowTo.tsx): the floor and a block, an exit, an extra. Each
// scene is a small level that is drawn step by step with the editor's own tools; with reduced motion it stands still.
import { createSignal, onCleanup } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { calm } from '../../shared/motion';
import { touchScreen } from '../../shared/prefs';
import type { Layout } from '../core/types';
import { levelPicture } from '../game/level-picture';
import { t } from '../i18n';
import { cropped, draw, N, onBlock, sheetOf, type FieldTool, type Stroke } from './tools';
import './editor.css';

const EMPTY = sheetOf({ rows: ['#######', '#.....#', '#.....#', '#######'], blocks: Array(4).fill('.......'), kinds: [], exits: [] });
const at = (x: number, y: number) => (7 + y) * N + 5 + x;

/** Each step of a stroke as a picture's level. */
function stroke(from: Layout[], tool: FieldTool, color: number, cells: number[]): Layout[] {
  let l = from.at(-1)!, s: Stroke = { tool, color };
  return [...from, ...cells.map((c, i) => { const d = draw(l, s, c, i === 0); l = d.level; s = d.stroke; return l; })];
}
const drawn = stroke([EMPTY], 'block', 1, [at(1, 0), at(2, 0), at(3, 0)]);
const exits = stroke([drawn.at(-1)!], 'exit', 1, [at(1, -1), at(2, -1), at(3, -1)]);
const ices = [1, 2, 3].reduce((all) => [...all, onBlock(all.at(-1)!, 'ice', 1, at(2, 0))!], [exits.at(-1)!]);

function Steps(props: { of: Layout[] }) {
  const last = props.of.length - 1, [i, setI] = createSignal(calm() ? last : 0);
  if (!calm()) {
    const timer = setInterval(() => setI((k) => (k > last + 1 ? 0 : k + 1)), 550);
    onCleanup(() => clearInterval(timer));
  }
  return <img class="escape-how" src={levelPicture(cropped(props.of[Math.min(i(), last)]!), 270, 150)} alt="" />;
}

export const howCards = (): HowCard[] => {
  const by = touchScreen() ? 'touch' : 'mouse';
  return [
    { scene: () => <Steps of={drawn} />, text: t(`ed.draw.${by}`) },
    { scene: () => <Steps of={exits} />, text: t(`ed.exit.${by}`) },
    { scene: () => <Steps of={ices} />, text: t(`ed.extra.${by}`) },
  ];
};
