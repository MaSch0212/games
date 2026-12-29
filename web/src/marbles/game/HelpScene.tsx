// A small board of the help, told step by step and drawn by the game's own renderer (help-scenes.ts). A step marks what its
// sentence speaks of, then opens its boxes; a wrong way is shown and taken back. A button plays the step again. With `hand` a pointer does the
// tapping (the Controls page). With reduced motion a step shows at once how it ends.
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { calm } from '../../shared/motion';
import { Button } from '../../shared/ui/Button';
import { compile } from '../core/board.js';
import { apply, happened, isOver, load, start } from '../core/play.js';
import type { State } from '../core/types';
import { t } from '../i18n';
import { type Cell, SCENES } from './help-scenes';
import { createRenderer, type Marks } from './renderer';
import './help.css';

/** What a step speaks of stays marked this long before its boxes open; the time between two of them; a wrong way stays in view. */
const READ_MS = 1300, NEXT_MS = 500, WRONG_MS = 1900;

export function HelpScene(props: { id: string; step?: () => number; hand?: 'touch' | 'mouse' }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, pimCanvas!: HTMLCanvasElement;
  const scene = SCENES[props.id]!, B = compile(scene.level), room = scene.level.room * 3;
  const [belt, setBelt] = createSignal(0), [acts, setActs] = createSignal(false), [hand, setHand] = createSignal<[number, number] | null>(null), [press, setPress] = createSignal(false);
  const step = () => Math.min(props.step?.() ?? 0, scene.steps.length - 1);
  let again = () => {};
  onMount(() => {
    const r = createRenderer(canvas, stage, { max: 74, pim: pimCanvas, rows: scene.rows ?? 3 }), quiet = () => calm();
    let run = 0;
    r.setStars(scene.stars ?? null);
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run), ms));
    const rest = (my: number) => new Promise<boolean>((ok) => r.settled(() => ok(my === run)));
    const cell = ([x, y]: Cell) => y * B.W + x, boxAt = (S: State, c: Cell) => S.a[B.cells + cell(c)]! - 2, middle = ([x, y]: Cell): [number, number] => [x + 0.5, y + 0.47];
    const marksOf = (k: number): Marks => { const s = scene.steps[k]!; return { cells: (s.cells ?? []).map(cell), trays: s.trays, belt: s.belt, drain: s.drain, arrows: (s.arrows ?? []).map(([a, b]) => [middle(a), b[0] === 'tray' ? r.spots().tray(b[1] as number) : middle(b as Cell)]) }; };
    /** Opens boxes one after the other. */
    async function open(from: State, list: Cell[], my: number, wrong = false): Promise<State | null> {
      let S = from;
      for (const c of list) {
        if (props.hand) { setHand(r.pointAt(...middle(c))); if (!(await wait(700, my))) return null; setPress(true); if (!(await wait(180, my))) return null; setPress(false); }
        const ev = happened(), next = apply(B, S, boxAt(S, c), ev);
        r.show(next, ev);
        S = next;
        if (wrong || c === list.at(-1)) r.setMood(isOver(B, S) ? 'lost' : 'fine');
        if (!(await wait(NEXT_MS, my))) return null;
      }
      if (!(await rest(my))) return null;
      setBelt(load(B, S) * 3);
      return S;
    }
    /** The board as step `k` finds it, then the step itself. */
    async function show(k: number) {
      const my = ++run, s = scene.steps[k]!;
      let S = start(B);
      for (const before of scene.steps.slice(0, k)) for (const c of before.open ?? []) S = apply(B, S, boxAt(S, c));
      setHand(null); setPress(false); setActs(!quiet() && !!(s.open || s.wrong || s.miss));
      r.load(B, S); r.setMood('fine'); r.setOver(false); r.setMarks(marksOf(k)); setBelt(load(B, S) * 3);
      if (quiet()) {
        for (const c of s.open ?? s.wrong ?? []) S = apply(B, S, boxAt(S, c));
        r.rewind(S, true); setBelt(load(B, S) * 3);
        if (s.wrong || s.miss) r.setMarks({ ...marksOf(k), belt: !!s.wrong, wrong: true, ring: s.miss && [cell(s.miss)] });
        return;
      }
      if (!s.open && !s.wrong && !s.miss) return;
      if (!props.hand && !(await wait(READ_MS, my))) return;
      if (s.miss) { for (let i = 0; i < 2; i++) { r.setMarks({ ...marksOf(k), cells: [], ring: [cell(s.miss)], wrong: true }); r.refuse(cell(s.miss)); if (!(await wait(700, my))) return; } }
      else if (s.wrong) {
        r.setMarks({ ring: s.wrong.map(cell), wrong: true });
        if (!(await wait(600, my))) return;
        r.setMarks(null);
        if (!(await open(S, s.wrong, my, true))) return;
        r.setMarks({ belt: true, wrong: true });
        if (!(await wait(WRONG_MS, my))) return;
        r.setMood('fine'); r.rewind(S); r.setMarks({ ...marksOf(k) }); setBelt(load(B, S) * 3);
        return;
      }
      if (!s.open) return;
      if (!props.hand) { r.setMarks({ ring: [cell(s.open[0]!)] }); if (!(await wait(500, my))) return; }
      r.setMarks(s.belt ? { belt: true } : null);
      const after = await open(S, s.open, my);
      if (!after) return;
      if (s.end) { r.setMood('won'); r.cheer(); }
      if (props.hand && (await wait(1800, my))) void show(k);
    }
    again = () => void show(step());
    createEffect(on(step, (k) => void show(k)));
    onCleanup(() => { run = -1; r.destroy(); });
  });
  return (
    <div ref={stage} class="marbles-help-stage">
      <canvas ref={canvas} aria-hidden="true" />
      <canvas ref={pimCanvas} class="marbles-pim" aria-hidden="true" />
      <span class="marbles-help-belt" aria-hidden="true" classList={{ on: !!scene.steps[step()]!.belt || !!scene.steps[step()]!.wrong }}><b>{belt()}</b> / {room}</span>
      <Show when={hand()}>{(p) => <span class="marbles-hand" classList={{ press: press(), touch: props.hand === 'touch' }} style={{ transform: `translate(${p()[0]}px, ${p()[1]}px)` }} aria-hidden="true"><i /><svg width="26" height="30" viewBox="0 0 26 30"><path d="M2 2 L2 23 L8 18 L12 28 L16 26 L12 17 L20 17 Z" /></svg></span>}</Show>
      <Show when={acts() && !props.hand}><Button shape="round" class="marbles-help-again" icon="rotate-ccw" label={t('replay')} onClick={() => again()} /></Show>
    </div>
  );
}
