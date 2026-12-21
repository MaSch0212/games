// Hive: one card of the strategy guide, played by the game's own renderer on a tiny level (guide-scenes.js). It shows
// the step as a tip does: the clues lit and the cell ringed for a while, then the cell opened and the rest of the
// board after it. The honey left stands in a corner (the small boards have no Pim with his sign) and lights up when
// the step counts it. It loops while its card is shown; a card not shown has no renderer. With reduced motion: the
// tip, standing still.
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { guess, honeyLeft, newPlay } from '../core/game.js';
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { findTip } from '../core/tips.js';
import { t } from '../i18n';
import { createRenderer, reducedMotion } from './renderer.js';
import { guideLevel } from './guide-scenes.js';

const START_MS = 700, TIP_MS = 3200, STEP_MS = 650, REST_MS = 1800;

export function GuideScene(props: { id: string; active: () => boolean }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [left, setLeft] = createSignal(0);
  const [counted, setCounted] = createSignal(false);
  onMount(() => {
    const board = parse(guideLevel(props.id));
    const tip = findTip(board, newPlay(board).open);
    if (!tip) return;
    // the tip's cell first, then the board as the solver goes on
    const order = [tip.cell, ...solve(board, { scale: 5 }).steps.flatMap((s: { cells: number[] }) => s.cells).filter((c: number) => c !== tip.cell)];
    let r: ReturnType<typeof createRenderer> | null = null, run = 0;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run && !!r), ms));
    const start = () => { const play = newPlay(board); r!.load(play); r!.calm(); r!.setTip(null); setCounted(false); setLeft(honeyLeft(board, play)); return play; };
    const show = () => { r!.setTip(tip); setCounted(tip.total); };
    async function loop(my: number) {
      while (my === run && r) {
        const play = start();
        if (!(await wait(START_MS, my))) return;
        show();
        if (!(await wait(TIP_MS, my))) return;
        for (const [k, c] of order.entries()) {
          guess(board, play, c, !!board.honey[c]);
          r.reveal(c);
          setLeft(honeyLeft(board, play));
          if (k === 0) { r.setTip(null); setCounted(false); }
          if (!(await wait(k === 0 ? STEP_MS * 2 : STEP_MS, my))) return;
        }
        if (!(await wait(REST_MS, my))) return;
      }
    }
    const stop = () => { run++; r?.destroy(); r = null; };
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, board, { silent: true });
      if (reducedMotion) { start(); show(); return; }
      void loop(++run);
    });
    onCleanup(stop);
  });
  return (
    <div ref={stage} class="hive-tut-stage hive-guide-stage" aria-hidden="true">
      <canvas ref={canvas} />
      <span class="hive-guide-left" classList={{ on: counted() }}><b>{left()}</b> {t('honeySign')}</span>
    </div>
  );
}
