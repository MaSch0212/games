// How Marbles' editor works, for the shared cards (shared/edit/HowTo.tsx): the boxes, the trays that come by themselves, an extra. Each
// scene is a small level that is drawn step by step with the editor's own tools; with reduced motion it stands still.
import { createSignal, onCleanup } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { calm } from '../../shared/motion';
import { touchScreen } from '../../shared/prefs';
import type { Layout } from '../core/types';
import { pictureOf } from '../game/level-picture';
import { drawField, drawLanes, fieldBox, geometryOf, viewOfLayout } from '../game/paint';
import { t } from '../i18n';
import { cropped, dealt, type Dealing, draw, N, sheetOf, type Stroke, tap } from './tools';
import './editor.css';

const AS: Dealing = { lanes: 3, mix: 'low', trays: 'plain', seed: 2 };
const EMPTY = sheetOf({ rows: ['....', '....'], parts: [], covers: [], lanes: [], room: 6 });
const at = (x: number, y: number) => (N - 2 + y) * N + 2 + x;

/** Each step of a stroke as a picture's level. */
function stroke(from: Layout[], tool: Stroke['tool'], color: number, cells: number[]): Layout[] {
  let l = from.at(-1)!, s: Stroke = { tool, color };
  return [...from, ...cells.map((c, i) => { const d = draw(l, s, c, i === 0); l = d.level; s = d.stroke; return l; })];
}
const drawn = stroke(stroke([EMPTY], 'box', 1, [at(0, 1), at(1, 1), at(2, 1)]), 'box', 2, [at(0, 0), at(1, 0)]);
const trays = drawn.map((l) => dealt(l, AS));
const extras = [...stroke([trays.at(-1)!], 'plate', 1, [at(0, 0), at(1, 0)])];
extras.push(tap(extras.at(-1)!, 'arrow', 1, at(2, 1)) as Layout);

/** The board alone, or with its first trays below it. */
function picture(sheet: Layout, lanes: boolean): string {
  const v = viewOfLayout(cropped(sheet)), g = geometryOf(v, 2), f = fieldBox(v);
  if (!lanes) return pictureOf(f, 270, 150, (c, x) => drawField(c, v, x));
  const gap = g.trays - 0.55 - (f.y + f.h);
  return pictureOf({ x: f.x, y: f.y, w: f.w, h: f.h + 2.1 }, 270, 170, (c, x) => { drawField(c, v, x); c.translate(0, -gap * x); drawLanes(c, v, g, x); });
}
function Steps(props: { of: Layout[]; lanes?: boolean }) {
  const last = props.of.length - 1, [i, setI] = createSignal(calm() ? last : 0);
  if (!calm()) {
    const timer = setInterval(() => setI((k) => (k > last + 1 ? 0 : k + 1)), 600);
    onCleanup(() => clearInterval(timer));
  }
  return <img class="marbles-how" src={picture(props.of[Math.min(i(), last)]!, !!props.lanes)} alt="" />;
}

export const howCards = (): HowCard[] => {
  const by = touchScreen() ? 'touch' : 'mouse';
  return [
    { scene: () => <Steps of={drawn} />, text: t(`ed.draw.${by}`) },
    { scene: () => <Steps of={trays} lanes />, text: t('ed.trays') },
    { scene: () => <Steps of={extras} />, text: t(`ed.extra.${by}`) },
  ];
};
