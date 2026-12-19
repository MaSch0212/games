// Hive: one help card's scene, played by the game's own renderer on a tiny level (tutorial-scenes.js): the caps come
// off in the order a player would find them, a wrong guess shakes first where the scene has one, the board celebrates
// where it shows the win, and a honey count or line clue keeps its spotlight on. It loops while its card is shown; a
// card not shown has no renderer. With reduced motion: the board solved.
import { createEffect, onCleanup, onMount } from 'solid-js';
import { guess, newPlay } from '../core/game.js';
import { RADIUS, parse } from '../core/rules.js';
import { createRenderer, reducedMotion } from './renderer.js';
import { SCENES, sceneLevel, sceneOrder } from './tutorial-scenes.js';

const STEP_MS = 800, START_MS = 900, REST_MS = 2000, WIN_MS = 1600;

export function TutorialScene(props: { id: string; active: () => boolean }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  onMount(() => {
    const sc = SCENES[props.id as keyof typeof SCENES] as { miss?: number[]; win?: boolean } | undefined;
    if (!sc) return;
    const board = parse(sceneLevel(props.id)), order = sceneOrder(props.id);
    const r0 = [...board.mark].indexOf(RADIUS);
    const hintKey = r0 >= 0 ? 'r' + r0 : board.lines.length ? 'l' + (board.lines.length - 1) : null;
    const missAt = sc.miss ? board.idx[sc.miss[1] * board.w + sc.miss[0]] : -1;
    let r: ReturnType<typeof createRenderer> | null = null, run = 0;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run && !!r), ms));
    const start = () => { const play = newPlay(board); r!.load(play); r!.calm(); r!.clearHints(); if (hintKey) r!.toggleHint(hintKey); return play; };
    async function loop(my: number) {
      while (my === run && r) {
        const play = start();
        if (!(await wait(START_MS, my))) return;
        if (missAt >= 0) { // the wrong guess: the cap flashes red three times and stays on
          guess(board, play, missAt, !board.honey[missAt]);
          for (let k = 0; k < 3; k++) { r.miss(missAt); if (!(await wait(560, my))) return; }
          if (!(await wait(STEP_MS * 1.5, my))) return;
        }
        for (const c of order) {
          guess(board, play, c, !!board.honey[c]);
          r.reveal(c);
          if (!(await wait(STEP_MS, my))) return;
        }
        if (sc!.win) { r.clearHints(); r.celebrate(); if (!(await wait(WIN_MS, my))) return; }
        if (!(await wait(REST_MS, my))) return;
      }
    }
    const stop = () => { run++; r?.destroy(); r = null; };
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, board, { silent: !sc.win });
      if (reducedMotion) { const play = start(); for (const c of order) guess(board, play, c, !!board.honey[c]); r.load(play); return; }
      void loop(++run);
    });
    onCleanup(stop);
  });
  return <div ref={stage} class="hive-tut-stage" aria-hidden="true"><canvas ref={canvas} /></div>;
}
