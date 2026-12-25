// One help card's scene: the game's own renderer plays a few moves on a tiny real board (tutorial-scenes.ts), in a loop
// while the card is shown. With reduced motion: the board and the move to make.
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { StarMeter } from '../../shared/play/StarMeter';
import { initialState, loadLevel, play } from '../core/engine.js';
import { t } from '../i18n';
import { createRenderer, reducedMotion } from './renderer.js';
import { SCENES } from './tutorial-scenes';
import './tutorial.css';

const LOOK_MS = 900, TIP_MS = 1000, REST_MS = 1700;

export function TutorialScene(props: { id: string }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [points, setPoints] = createSignal(0); // the card about winning: what the meter shows
  onMount(() => {
    const scene = SCENES[props.id]!, L = loadLevel({ colors: 6, goals: { points: 1e6 }, ...scene });
    const r = createRenderer(canvas, stage, L, { silent: true, bare: true });
    let gone = false;
    const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
    onCleanup(() => { gone = true; r.destroy(); });
    r.load(initialState(L));
    if (reducedMotion) { r.hint(scene.moves[0]!); return; }
    void (async () => {
      while (!gone) {
        let st = initialState(L);
        r.load(st);
        setPoints(0);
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
      <div ref={stage} class="jewels-tut-stage" aria-hidden="true"><canvas ref={canvas} /></div>
    </>
  );
}
