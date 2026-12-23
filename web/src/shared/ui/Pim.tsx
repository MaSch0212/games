// Pim, the character of every game, as a picture: in a dialog, beside an empty list, while something loads. He wears
// what the player chose. The boards draw him themselves (crates/game/paint.js).
import { createEffect, createSignal, onCleanup } from 'solid-js';
import { aside, drawPlayer, pixelRatio } from '../../crates/game/paint.js';
import { wardrobe, type Outfit } from '../../crates/state/outfit';
import { calm } from '../motion';
import { onThemeChange } from '../theme';
import './pim.css';

/** idle: there; happy: something is won or ready; shocked: something failed; sad: it is over; looking: he finds nothing */
export type Mood = 'idle' | 'happy' | 'shocked' | 'sad' | 'looking';
const FACE: Record<Mood, object> = { idle: { lookY: 0.3 }, happy: { happy: true }, shocked: { shock: 1, bang: false }, sad: { lookY: 0.8, blink: 0.35 }, looking: { lookX: 0, lookY: -0.8 } };
const LOOKS = [-0.8, 0, 0.8, 0]; // where he looks around, one after the other

/** `outfit`: 'worn' (default) what he wears now, null nothing, or one of them. `motion` stands still with reduced motion. */
export type PimProps = {
  mood?: Mood; size: number; outfit?: Outfit | null | 'worn'; motion?: 'bob' | 'hop' | 'none'; label?: string;
  /** a hat a game puts on him: drawn at `top`, the top of his body, `r` its radius */
  hat?: (ctx: CanvasRenderingContext2D, x: number, top: number, r: number) => void;
};
export function Pim(props: PimProps) {
  let canvas!: HTMLCanvasElement;
  const [look, setLook] = createSignal(1);
  const paint = () => {
    const mood = props.mood ?? 'idle', outfit = props.outfit === undefined || props.outfit === 'worn' ? wardrobe.worn() : props.outfit;
    const face = mood === 'looking' ? { ...FACE.looking, lookX: LOOKS[look() % LOOKS.length] } : FACE[mood];
    const ctx = canvas.getContext('2d'), size = props.size, dpr = pixelRatio();
    if (!ctx) return;
    canvas.width = canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    aside(ctx, outfit, () => drawPlayer(size / 2, size * 0.66, size * 0.74, 1, face));
    props.hat?.(ctx, size / 2, size * (0.66 - 0.74 * 0.33), size * 0.74 * 0.33);
  };
  createEffect(paint);
  onCleanup(onThemeChange(paint));
  createEffect(() => {
    if (props.mood !== 'looking' || calm()) return;
    const timer = setInterval(() => setLook((n) => n + 1), 1100);
    onCleanup(() => clearInterval(timer));
  });
  return <canvas ref={canvas} class="ui-pim" data-motion={props.motion ?? 'none'} style={{ width: `${props.size}px`, height: `${props.size}px`, '--pim': `${props.size}px` }}
    role={props.label ? 'img' : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : 'true'} />;
}
