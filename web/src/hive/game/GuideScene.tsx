// Hive: one worked example of the strategy guide, shown step by step by the game's own renderer on a tiny level
// (guide-scenes.js). A step marks what its sentence speaks of: the clues rimmed, cells washed in the clues' colour,
// arrows from a clue to them; the cells it settles are ringed, then opened. Going back shows the board as it was.
// Where an example counts the honey left, it stands in a corner (the small boards have no Pim with his sign) and
// lights up on the steps that count it; the other examples do not show it (it would only be one more thing to read).
// A step that opens cells has a button to play it again (the owner: it played while they were still reading). With reduced motion a step shows its cells open at once. A card not shown has no renderer.
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { guess, honeyLeft, newPlay } from '../core/game.js';
import { parse } from '../core/rules.js';
import { Button } from '../../shared/ui/Button';
import { t } from '../i18n';
import { createRenderer, reducedMotion } from './renderer.js';
import { guideLevel, guideSteps } from './guide-scenes.js';
import './guide-scene.css';

/** A step's cells stay ringed this long, then open one after the other. */
const RING_MS = 1100, OPEN_MS = 320;

export function GuideScene(props: { tech: string; example: unknown; active: () => boolean; step: () => number }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [left, setLeft] = createSignal(0);
  const [counted, setCounted] = createSignal(false);
  const [sign, setSign] = createSignal(false);
  const [moves, setMoves] = createSignal(false); // whether the step shown has something to play again
  let again = () => {};
  onMount(() => {
    const board = parse(guideLevel(props.example));
    const steps = guideSteps(props.tech, props.example);
    setSign(steps.some((s: { left: boolean }) => s.left));
    let r: ReturnType<typeof createRenderer> | null = null, run = 0;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run && !!r), ms));
    /** The board as step `k` finds it (every earlier step's cells open), then the step itself. */
    async function show(k: number) {
      if (!r) return;
      const my = ++run, step = steps[Math.min(k, steps.length - 1)];
      const play = newPlay(board);
      const open = (c: number) => guess(board, play, c, !!board.honey[c]);
      for (const s of steps.slice(0, k)) s.open.forEach(open);
      if (reducedMotion) step.open.forEach(open);
      // (an arrow to a cell the step opens goes with the ring: over an open cell it would lie on its number)
      const mark = (ring: number[], opened = false) => ({
        cell: ring[0] ?? -1, cells: ring.map((cell) => ({ cell })), from: step.from, total: step.left, group: step.group,
        arrows: opened ? step.arrows.filter(([, to]: [unknown, number]) => !step.open.includes(to)) : step.arrows,
      });
      r.load(play); r.calm();
      r.setTip(step.rest ? null : mark(reducedMotion ? [] : step.open, reducedMotion));
      setCounted(step.left); setLeft(honeyLeft(board, play));
      setMoves(!reducedMotion && step.open.length > 0);
      if (reducedMotion || !step.open.length) return;
      if (!(await wait(step.rest ? OPEN_MS : RING_MS, my))) return;
      for (const c of step.open) {
        open(c); r.reveal(c);
        setLeft(honeyLeft(board, play));
        if (!(await wait(OPEN_MS, my))) return;
      }
      // (the ring goes once its cells are open; what the step spoke of stays)
      if (!step.rest) r.setTip(mark([], true));
    }
    const stop = () => { run++; r?.destroy(); r = null; };
    again = () => { if (r) void show(props.step()); };
    createEffect(on([props.active, props.step], ([active, step]) => {
      if (!active) { stop(); return; }
      r ??= createRenderer(canvas, stage, board, { silent: true, help: true, edge: 12 });
      void show(step);
    }));
    onCleanup(stop);
  });
  return (
    <div ref={stage} class="hive-tut-stage hive-guide-stage">
      <canvas ref={canvas} aria-hidden="true" />
      <Show when={sign()}><span class="hive-guide-left" aria-hidden="true" classList={{ on: counted() }}><b>{left()}</b> {t('honeySign')}</span></Show>
      <Show when={moves()}>
        <Button shape="round" class="hive-guide-again" icon="rotate-ccw" label={t('guide.replay')} onClick={() => again()} />
      </Show>
    </div>
  );
}
