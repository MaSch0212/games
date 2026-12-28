// Hive: a Controls page's scene. A pointer plays the control on a small board drawn by the game's own renderer: an
// arrow with a mouse beside it whose button in use lights up, or on a touch screen a hand whose fingertip is the point
// (a ring where it presses, and a second hand for a pinch). A click or a tap opens a cap (the words for it stand below), lights a clue or pauses, the wheel or a pinch zooms, a drag moves the board. It loops while its card is shown. With reduced
// motion: the board as the control leaves it, no pointer.
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { clicksSwapped } from '../../shared/prefs';
import { guess, newPlay } from '../core/game.js';
import { RADIUS, parse } from '../core/rules.js';
import { t } from '../i18n';
import { ModeTrack } from './ModeTrack';
import { createRenderer, reducedMotion } from './renderer.js';
import { controlLevel, sceneOrder } from './tutorial-scenes.js';
import './help.css';

const MOVE_MS = 800, PRESS_MS = 400, REST_MS = 1800;
/** A pinch: how far each fingertip sits from the middle (px along each axis), closed and spread. */
const PINCH = [9, 38];

type Renderer = ReturnType<typeof createRenderer>;
type Btn = 'left' | 'right' | 'wheel' | null;

export function ControlScene(props: { id: string; touch: boolean; active: () => boolean }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, pauseBtn!: HTMLSpanElement, switchEl!: HTMLSpanElement;
  const [at, setAt] = createSignal<[number, number] | null>(null);
  // mouse: the button in use, lit on the mouse beside the arrow
  const [btn, setBtn] = createSignal<Btn>(null);
  // touch: the second hand of a pinch
  const [two, setTwo] = createSignal<[number, number] | null>(null);
  const [press, setPress] = createSignal(false);
  const [drag, setDrag] = createSignal(false);
  // touch, the page about opening caps: the game's Honey/Empty switch, which the hand taps before a cap of the other kind
  const [mode, setMode] = createSignal<'honey' | 'empty'>('honey');
  const withSwitch = () => props.touch && props.id === 'open';
  // mouse, the same page: the words for the button the next click uses
  const [said, setSaid] = createSignal<'honey' | 'empty' | null>(null);
  const withWords = () => !props.touch && props.id === 'open';
  const [paused, setPaused] = createSignal(false);
  const [secs, setSecs] = createSignal(0);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  onMount(() => {
    const board = parse(controlLevel(props.id));
    const order = props.id === 'open' || props.id === 'pause' ? sceneOrder('count') : [];
    let r: Renderer | null = null, run = 0, tick = 0, clockOn = false;
    const live = (my: number) => my === run && !!r;
    const wait = (ms: number, my: number) => new Promise<boolean>((ok) => setTimeout(() => ok(live(my)), ms));
    // canvas px to stage px (the canvas sits centred in its stage)
    const onStage = ([x, y]: [number, number]): [number, number] => [canvas.offsetLeft + x, canvas.offsetTop + y];
    const moveTo = async (p: [number, number], my: number, ms = MOVE_MS) => {
      setAt(onStage(p));
      if (!props.touch) r!.setPointer(p[0], p[1]);
      return wait(ms, my);
    };
    const click = async (b: Btn, my: number, hold = PRESS_MS) => {
      setBtn(b); setPress(true);
      const ok = await wait(hold, my);
      setPress(false);
      return ok;
    };
    const reset = () => {
      const play = newPlay(board);
      r!.load(play); r!.clearHints(); r!.setHidden(false); r!.setPointer(null, null);
      setPaused(false); setSecs(0); clockOn = false; setBtn(null); setTwo(null); setPress(false); setDrag(false); setAt(null); setMode('honey'); setSaid(null);
      return play;
    };
    // an element's centre in canvas px (measured on screen: the switch's halves sit inside the switch, not the stage)
    const centre = (el: HTMLElement): [number, number] => {
      const e = el.getBoundingClientRect(), c = canvas.getBoundingClientRect(), k = canvas.clientWidth / (c.width || 1);
      return [(e.left + e.width / 2 - c.left) * k, (e.top + e.height / 2 - c.top) * k];
    };
    const open = async (play: ReturnType<typeof newPlay>, c: number, my: number) => {
      const honey = !!board.honey[c];
      if (withSwitch() && switchEl && (mode() === 'honey') !== honey) {
        if (!(await moveTo(centre(switchEl), my))) return false;
        if (!(await click('left', my))) return false;
        setMode(honey ? 'honey' : 'empty');
        if (!(await wait(300, my))) return false;
      }
      setSaid(honey ? 'honey' : 'empty');
      if (!(await moveTo(r!.pointOf(c), my))) return false;
      if (!(await click(honey !== clicksSwapped() || props.touch ? 'left' : 'right', my))) return false;
      guess(board, play, c, honey); r!.reveal(c);
      return wait(350, my);
    };
    const radius = [...board.mark].indexOf(RADIUS);

    const scripts: Record<string, (my: number) => Promise<boolean>> = {
      async open(my) {
        const play = reset();
        if (!(await wait(700, my))) return false;
        for (const c of order) if (!(await open(play, c, my))) return false;
        return wait(REST_MS, my);
      },
      async hint(my) {
        reset();
        // a number lit, looked at, and turned off again: first the one beside the comb, then the one on honey
        if (!(await wait(700, my))) return false;
        for (const [p, key] of [[r!.tabPoint(0), 'l0'], [r!.pointOf(radius), 'r' + radius]] as const) {
          if (!(await moveTo(p, my))) return false;
          for (const ms of [2000, 900]) {
            if (!(await click('left', my))) return false;
            r!.toggleHint(key);
            if (!(await wait(ms, my))) return false;
          }
        }
        return wait(REST_MS / 2, my);
      },
      async view(my) {
        // zoom around (cx, cy): the wheel turns, or two fingers spread (or close) from spread[0] to spread[1] apart
        const zoom = async (cx: number, cy: number, steps: number, f: number, spread: number[], my: number) => {
          setBtn('wheel');
          if (props.touch) { setPress(true); setDrag(true); }
          for (let k = 0; k <= steps; k++) {
            if (props.touch) {
              const d = spread[0] + ((spread[1] - spread[0]) * k) / steps;
              setAt(onStage([cx - d, cy + d])); setTwo(onStage([cx + d, cy - d]));
            }
            if (k < steps) r!.zoomAt(cx, cy, f);
            if (!(await wait(45, my))) return false;
          }
          setBtn(null); setTwo(null); setPress(false); setDrag(false);
          return true;
        };
        reset();
        const w = canvas.clientWidth, h = canvas.clientHeight, x = w * 0.36, y = h * 0.45;
        if (!(await wait(700, my))) return false;
        if (!(await moveTo(props.touch ? [x - PINCH[0], y + PINCH[0]] : [x, y], my))) return false;
        if (!(await zoom(x, y, 14, 1.07, PINCH, my))) return false;
        if (!(await wait(500, my))) return false;
        // a drag: the pointer holds on to the board, so it moves exactly as far as the board does (no glide; the board
        // stops at its edge, and so does the pointer)
        setBtn('left'); setPress(true); setDrag(true);
        const steps = 18, dx = w * 0.3, dy = h * 0.12, b0 = r!.pointOf(0);
        let end: [number, number] = [x, y];
        for (let k = 1; k <= steps; k++) {
          r!.pan(dx / steps, dy / steps);
          const b = r!.pointOf(0);
          end = [x + b[0] - b0[0], y + b[1] - b0[1]];
          setAt(onStage(end));
          if (!(await wait(40, my))) return false;
        }
        setPress(false); setDrag(false);
        if (!(await wait(700, my))) return false;
        if (props.touch && !(await moveTo([end[0] - PINCH[1], end[1] + PINCH[1]], my, 450))) return false;
        if (!(await zoom(end[0], end[1], 22, 1 / 1.07, [PINCH[1], PINCH[0]], my))) return false;
        return wait(REST_MS, my);
      },
      async pause(my) {
        const play = reset();
        const btn = (): [number, number] => [pauseBtn.offsetLeft + pauseBtn.offsetWidth / 2 - canvas.offsetLeft, pauseBtn.offsetTop + pauseBtn.offsetHeight / 2 - canvas.offsetTop];
        const pressBtn = async () => {
          if (!(await moveTo(btn(), my))) return false;
          return click('left', my);
        };
        if (!(await wait(700, my))) return false;
        for (const c of order.slice(0, 2)) { if (!(await open(play, c, my))) return false; clockOn = true; }
        if (!(await pressBtn())) return false;
        setPaused(true); r!.setHidden(true); clockOn = false;
        if (!(await wait(2000, my))) return false;
        if (!(await pressBtn())) return false;
        setPaused(false); r!.setHidden(false); clockOn = true;
        for (const c of order.slice(2)) if (!(await open(play, c, my))) return false;
        clockOn = false;
        return wait(REST_MS, my);
      },
    };

    const stop = () => { run++; clearInterval(tick); r?.destroy(); r = null; };
    createEffect(() => {
      if (!props.active()) { stop(); return; }
      if (r) return;
      r = createRenderer(canvas, stage, board, { silent: true, help: true, edge: 12 });
      if (withSwitch() || withWords()) r.setInsets({ top: 0, right: 0, bottom: 44, left: 0 }); // the comb stands over the switch (or the words)
      if (reducedMotion) {
        const play = reset();
        if (props.id === 'open' || props.id === 'pause') for (const c of order) guess(board, play, c, !!board.honey[c]);
        if (props.id === 'hint') { r.toggleHint('l0'); r.toggleHint('r' + radius); }
        r.load(play);
        return;
      }
      // the clock of the pause page: it runs from the first cap off while not paused
      if (props.id === 'pause') tick = window.setInterval(() => { if (clockOn) setSecs((s) => s + 1); }, 1000);
      const my = ++run;
      void (async () => { while (live(my) && (await scripts[props.id](my))); })();
    });
    onCleanup(stop);
  });

  return (
    <div ref={stage} class="hive-tut-stage hive-ctl" classList={{ paused: paused() }} aria-hidden="true">
      <canvas ref={canvas} />
      <Show when={props.id === 'pause'}>
        <span ref={pauseBtn} class="hive-ctl-btn"><Icon name={paused() ? 'play' : 'pause'} /><b>{fmt(secs())}</b></span>
      </Show>
      <Show when={withSwitch()}>
        <span class="hive-ctl-mode">
          <b classList={{ on: mode() === 'honey' }}>{t('modeHoney')}</b>
          <span ref={switchEl} class="hive-switch" classList={{ empty: mode() === 'empty' }}><ModeTrack /></span>
          <b classList={{ on: mode() === 'empty' }}>{t('modeEmpty')}</b>
        </span>
      </Show>
      <Show when={withWords() && said()}>
        {(kind) => <span class="hive-ctl-said"><i class={`hive-chip ${kind()}`} />{t(`ctl.said.${kind()}${clicksSwapped() ? '.swapped' : ''}`)}</span>}
      </Show>
      <Show when={at()}>
        {(p) => (
          <div class="hive-ctl-pointer" classList={{ press: press(), touch: props.touch, drag: drag(), flip: p()[0] > stage.clientWidth - 70 }} style={{ transform: `translate(${p()[0]}px, ${p()[1]}px)` }}>
            <Show when={props.touch} fallback={
              <svg viewBox="0 0 16 24" width="24" height="36"><path d="M1 1 L1 19 L5.5 15 L8.5 22 L11.5 20.6 L8.5 14 L14 14 Z" /></svg>
            }>
              <i class="ripple" />
              <svg class="hive-ctl-hand" viewBox="0 0 22 30" width="33" height="45">
                <path d="M7 1 C8.7 1 9.5 2 9.5 3.5 L9.5 12 C10 11 12.5 11 13 12.5 C13.5 11.5 16 11.5 16.5 13.2 C17 12.4 19.5 12.5 19.8 14.5 L19.8 21 C19.8 26 17 29 12.5 29 L10 29 C7 29 5.5 27.5 4 25 L1 19.5 C0.3 18.2 1 16.8 2.3 16.8 C3.3 16.8 4 17.5 4.5 18.3 L4.5 3.5 C4.5 2 5.3 1 7 1 Z" />
              </svg>
            </Show>
            <Show when={!props.touch}>
              <svg class="hive-ctl-mouse" viewBox="0 0 20 30" width="40" height="60">
                <path class="body" d="M2 11 Q2 1 10 1 Q18 1 18 11 L18 20 Q18 29 10 29 Q2 29 2 20 Z" />
                <path classList={{ lit: press() && btn() === 'left' }} d="M2.6 11 Q2.6 1.6 9.4 1.6 L9.4 11 Z" />
                <path classList={{ lit: press() && btn() === 'right' }} d="M10.6 1.6 Q17.4 1.6 17.4 11 L10.6 11 Z" />
                <rect classList={{ lit: btn() === 'wheel', spin: btn() === 'wheel' }} x="8.4" y="4" width="3.2" height="6" rx="1.6" />
              </svg>
            </Show>
          </div>
        )}
      </Show>
      <Show when={two()}>
        {(p) => (
          <div class="hive-ctl-pointer touch press drag second" style={{ transform: `translate(${p()[0]}px, ${p()[1]}px)` }}>
            <i class="ripple" />
              <svg class="hive-ctl-hand" viewBox="0 0 22 30" width="33" height="45">
                <path d="M7 1 C8.7 1 9.5 2 9.5 3.5 L9.5 12 C10 11 12.5 11 13 12.5 C13.5 11.5 16 11.5 16.5 13.2 C17 12.4 19.5 12.5 19.8 14.5 L19.8 21 C19.8 26 17 29 12.5 29 L10 29 C7 29 5.5 27.5 4 25 L1 19.5 C0.3 18.2 1 16.8 2.3 16.8 C3.3 16.8 4 17.5 4.5 18.3 L4.5 3.5 C4.5 2 5.3 1 7 1 Z" />
              </svg>
          </div>
        )}
      </Show>
    </div>
  );
}
