// Hive: one help card's scene, played by the game's own renderer on a tiny level (tutorial-scenes.js): the caps come
// off one after another, a wrong guess shakes, a hint shows what a clue counts. It loops while its card is shown; a card
// not shown has no renderer. With reduced motion: the board solved, its hint on.
import { createEffect, onCleanup, onMount } from 'solid-js';
import { guess, newPlay } from '../core/game.js';
import { parse } from '../core/rules.js';
import { createRenderer, reducedMotion } from './renderer.js';
import { SCENES, sceneLevel } from './tutorial-scenes.js';

const STEP_MS = 650, START_MS = 700, REST_MS = 1800;

export function TutorialScene(props: { id: string; active: () => boolean }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  onMount(() => {
    const sc = SCENES[props.id as keyof typeof SCENES] as { open: number[][]; miss?: number[]; hint?: string } | undefined;
    if (!sc) return;
    const board = parse(sceneLevel(props.id));
    const at = ([x, y]: number[]) => board.idx[y * board.w + x];
    const hintKey = !sc.hint ? null : sc.hint[0] === 'l' ? sc.hint : 'r' + at(sc.hint.slice(1).split(',').map(Number));
    let r: ReturnType<typeof createRenderer> | null = null, run = 0;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run && !!r), ms));
    async function loop(my: number) {
      while (my === run && r) {
        const play = newPlay(board);
        r.load(play);
        r.clearHints();
        if (hintKey) r.toggleHint(hintKey);
        if (!(await wait(START_MS, my))) return;
        if (sc!.miss) { const c = at(sc!.miss); guess(board, play, c, !board.honey[c]); r.miss(c); if (!(await wait(STEP_MS * 1.3, my))) return; }
        for (const xy of sc!.open) {
          const c = at(xy);
          if (c < 0 || play.open[c]) continue;
          guess(board, play, c, !!board.honey[c]);
          r.reveal(c);
          if (!(await wait(STEP_MS, my))) return;
        }
        if (!(await wait(REST_MS, my))) return;
      }
    }
    const stop = () => { run++; r?.destroy(); r = null; };
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, board, { silent: true });
      if (reducedMotion) {
        const play = newPlay(board);
        for (const xy of sc.open) { const c = at(xy); if (c >= 0) guess(board, play, c, !!board.honey[c]); }
        r.load(play);
        if (hintKey) r.toggleHint(hintKey);
        return;
      }
      void loop(++run);
    });
    onCleanup(stop);
  });
  return <div ref={stage} class="hive-tut-stage" aria-hidden="true"><canvas ref={canvas} /></div>;
}
