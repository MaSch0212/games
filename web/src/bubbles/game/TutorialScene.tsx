// Bubbles: one tutorial card's scene, played by the game's own renderer on a tiny real level (tutorial-scenes.js): the
// cannon turns, fires, and the board does what the real game does. It loops while its card is shown; a card not shown
// has no renderer at all. With reduced motion: the first moment, the cannon aimed.
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import { shoot, swapped } from '../core/engine.js';
import { createRenderer, reducedMotion } from './renderer.js';
import { t } from '../i18n';
import { StarMeter } from './StarMeter';
import { aimAt, cellOf, METER, SCENES, sceneLevel } from './tutorial-scenes.js';

const AIM_AT = 500, AIM_MS = 650, FIRE_GAP = 250, SWAP_MS = 900, REST_MS = 1700;

export function TutorialScene(props: { id: string; active: () => boolean }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  const [points, setPoints] = createSignal(0); // the stars card: what the meter shows
  onMount(() => {
    const sc = SCENES[props.id];
    if (!sc) return;
    const { L, st: st0 } = sceneLevel(props.id);
    let r: ReturnType<typeof createRenderer> | null = null, run = 0;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(my === run && !!r), ms));
    /** Turns the cannon from `from` to `to` degrees, smoothly. */
    const turn = (from: number, to: number, my: number) => new Promise<boolean>((ok) => {
      const t0 = performance.now();
      const f = () => {
        if (my !== run || !r) { ok(false); return; }
        const k = Math.min(1, (performance.now() - t0) / AIM_MS), e = (1 - Math.cos(k * Math.PI)) / 2;
        r.setAim(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(f); else ok(true);
      };
      requestAnimationFrame(f);
    });
    async function loop(my: number) {
      while (my === run && r) {
        let st = st0, aim = 90;
        r.load(st); r.setAim(aim); setPoints(0);
        if (!(await wait(AIM_AT, my))) return;
        for (const s of sc.steps) {
          if (s === 'swap') { st = swapped(st); r.swap(st); if (!(await wait(SWAP_MS, my))) return; continue; }
          if (s === 'party') { const base = st.score ?? 0, ms = r.celebrate(METER.left, [1, 3, 4], METER.each, (k: number) => { if (my === run) setPoints(base + (k + 1) * METER.each); }); if (!(await wait(ms + 600, my))) return; continue; }
          const deg = s.deg ?? aimAt(L, st, cellOf(s.at!), s.via), shot = deg == null ? null : shoot(L, st, deg, s.power);
          if (!shot) return;
          if (s.power) r.setPower(s.power);
          if (!(await turn(aim, deg!, my)) || !(await wait(FIRE_GAP, my))) return;
          aim = deg!;
          await r.play(shot, shot.state); // (the power-up leaves the cannon as it fires)
          if (my !== run || !r) return;
          st = shot.state;
          r.show(st);
          setPoints(st.score ?? 0);
        }
        if (!(await wait(REST_MS, my))) return;
      }
    }
    const stop = () => { run++; r?.destroy(); r = null; };
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, L, { follow: true, silent: true });
      if (reducedMotion) { r.load(st0); const s = sc.steps.find((x) => typeof x === 'object'); if (typeof s === 'object' && s.power) r.setPower(s.power); r.setAim(typeof s === 'object' ? s.deg ?? aimAt(L, st0, cellOf(s.at!), s.via) ?? 90 : 90); return; }
      void loop(++run);
    });
    onCleanup(stop);
  });
  return (
    <>
      <Show when={props.id === 'stars'}>
        <StarMeter value={points()} one={METER.one} two={METER.two} three={METER.three} label={t('points')} />
      </Show>
      <div ref={stage} class="bubbles-tut-stage" classList={{ short: props.id === 'stars' }} aria-hidden="true"><canvas ref={canvas} /></div>
    </>
  );
}
