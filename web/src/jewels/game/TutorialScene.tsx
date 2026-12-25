// One help card's scene: the game's own renderer plays a few moves on a tiny real board (tutorial-scenes.ts), in a loop
// while the card is shown. A swap that does not work gets a red cross. With reduced motion: the board and the move to make.
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { StarMeter } from '../../shared/play/StarMeter';
import { movable } from '../core/cells.js';
import { initialState, loadLevel, play } from '../core/engine.js';
import { t } from '../i18n';
import { createRenderer, reducedMotion } from './renderer.js';
import { SCENES } from './tutorial-scenes';
import './tutorial.css';

const LOOK_MS = 900, TIP_MS = 1000, REST_MS = 1700, CROSS_MS = 1500;

export function TutorialScene(props: { id: string }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [points, setPoints] = createSignal(0); // the card about winning: what the meter shows
  const [refused, setRefused] = createSignal(false);
  onMount(() => {
    const scene = SCENES[props.id]!, L = loadLevel({ colors: 6, goals: { points: 1e6 }, ...scene });
    const r = createRenderer(canvas, stage, L, { silent: true, bare: true });
    let gone = false;
    const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
    onCleanup(() => { gone = true; r.destroy(); });
    r.load(initialState(L));
    const no = scene.refused;
    if (reducedMotion) { r.hint(no ? { kind: 'swap', ...no } : scene.moves[0]!); setRefused(!!no); return; }
    void (async () => {
      while (!gone) {
        let st = initialState(L);
        r.load(st);
        setPoints(0);
        if (no) {
          await wait(LOOK_MS);
          if (gone) return;
          r.hint({ kind: 'swap', ...no });
          await wait(TIP_MS);
          if (gone) return;
          r.hint(null);
          const cells = initialState(L).cells;
          if (movable(cells[no.a]!) && movable(cells[no.b]!)) await r.refuse(no.a, no.b); // (a chained one does not even swing)
          if (gone) return;
          setRefused(true);
          await wait(CROSS_MS);
          if (gone) return;
          setRefused(false);
        }
        for (const move of scene.moves) {
          await wait(LOOK_MS);
          if (gone) return;
          r.hint(move);
          await wait(TIP_MS);
          if (gone) return;
          const result = play(L, st, move)!;
          await r.play(result, move);
          st = result.state;
          setPoints(st.score);
        }
        await wait(REST_MS);
      }
    })();
  });
  return (
    <>
      <Show when={props.id === 'win'}><StarMeter value={points()} marks={[80, 160]} label={t('points')} /></Show>
      <div ref={stage} class="jewels-tut-stage" aria-hidden="true"><canvas ref={canvas} /><Show when={refused()}><span class="ui-help-no"><Icon name="x" /></span></Show></div>
    </>
  );
}
