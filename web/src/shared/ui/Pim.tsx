// Pim, the character of every game, as a picture: in a dialog, beside an empty list, while something loads. He wears
// what the player chose. The boards draw him themselves (crates/game/paint.js).
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { aside, drawPlayer, pixelRatio } from '../../crates/game/paint.js';
import { wardrobe, type Outfit } from '../../crates/state/outfit';
import { onThemeChange } from '../theme';
import './pim.css';

/** idle: there; happy: something is won or ready; shocked: something failed; looking: he finds nothing */
export type Mood = 'idle' | 'happy' | 'shocked' | 'looking';
const FACE: Record<Mood, object> = { idle: { lookY: 0.3 }, happy: { happy: true }, shocked: { shock: 1, bang: false }, looking: { lookX: 0, lookY: -0.8 } };
const LOOKS = [-0.8, 0, 0.8, 0]; // where he looks around, one after the other

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `outfit`: 'worn' (default) what he wears now, null nothing, or one of them. `motion` stands still with reduced motion. */
export function Pim(props: { mood?: Mood; size: number; outfit?: Outfit | null | 'worn'; motion?: 'bob' | 'hop' | 'none'; label?: string }) {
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
  };
  createEffect(paint);
  onCleanup(onThemeChange(paint));
  onMount(() => {
    if (props.mood !== 'looking' || still()) return;
    const timer = setInterval(() => setLook((n) => n + 1), 1100);
    onCleanup(() => clearInterval(timer));
  });
  return <canvas ref={canvas} class="ui-pim" data-motion={props.motion ?? 'none'} style={{ width: `${props.size}px`, height: `${props.size}px` }}
    role={props.label ? 'img' : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : 'true'} />;
}
