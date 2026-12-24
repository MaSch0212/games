// The best solution, move by move: a slider to jump to any of them, and the buttons of a player. It takes the place of
// the drawing tools; the keys are the arrows, Space, and Escape to go on building.
import { createEffect, createSignal, on, onCleanup, onMount, untrack } from 'solid-js';
import { sfx } from '../audio';
import { playLayout } from '../layout';
import { Tool } from '../play/PlayFrame';
import { overlayOpen } from '../ui/overlay';
import { Slider } from '../ui/Slider';
import { t } from './strings';
import './solution-player.css';

export type Solution = {
  /** how many moves it has, and how many are made on the board: 0 to `moves` */
  moves: number; at: number; onAt: (at: number) => void;
  /** beside the move ("3 pushes") */
  detail?: string;
  /** ms for a move while it plays */
  pace?: number;
  /** back to the drawing tools */
  onClose: () => void;
};

/** `viewing`: the level can not be edited, so there is nothing to go back to but the level. */
export function SolutionPlayer(props: Solution & { viewing?: boolean }) {
  let play!: HTMLButtonElement;
  onMount(() => play.focus({ preventScroll: true })); // what opened it is gone
  const [playing, setPlaying] = createSignal(false);
  const go = (to: number) => props.onAt(Math.max(0, Math.min(props.moves, to)));
  /** by hand: it stops playing */
  const step = (to: number) => { setPlaying(false); go(to); };
  const toggle = () => { if (!playing() && props.at >= props.moves) go(0); setPlaying(!playing()); };
  createEffect(on(playing, (now) => {
    if (!now) return;
    const timer = setInterval(() => untrack(() => {
      if (props.at < props.moves) go(props.at + 1);
      if (props.at >= props.moves) setPlaying(false);
    }), props.pace ?? 260);
    onCleanup(() => clearInterval(timer));
  }));
  const keys = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || overlayOpen()) return;
    const on = e.target instanceof HTMLElement ? e.target : null;
    if (on?.closest('input:not([type="range"]), textarea')) return;
    const act = e.key === 'ArrowLeft' ? () => step(props.at - 1) : e.key === 'ArrowRight' ? () => step(props.at + 1) : e.key === 'Home' ? () => step(0) : e.key === 'End' ? () => step(props.moves)
      : e.key === ' ' && !on?.closest('button, a') && !e.repeat ? () => { toggle(); sfx(playing() ? 'on' : 'off'); } : null;
    if (!act) return;
    e.preventDefault(); // the slider's own step too: one press is one move
    act();
  };
  addEventListener('keydown', keys, true);
  onCleanup(() => removeEventListener('keydown', keys, true));
  const wide = () => { const l = playLayout(); return l !== 'phone' && l !== 'phone-side'; };
  return (
    <div class="ui-solution" role="group" aria-label={t('solution')}>
      <div class="ui-solution-line">
        <div class="ui-solution-at"><strong>{t('move', { k: props.at, n: props.moves })}</strong><span>{props.detail}</span></div>
        <Slider label={t('moveLabel')} value={props.at} min={0} max={Math.max(1, props.moves)} text={(k) => t('move', { k, n: props.moves })} onChange={step} />
      </div>
      <div class="ui-solution-steps">
        {/* on larger screens the way back to building is in the bar (EditFrame) */}
        {wide() ? null : <Tool icon={props.viewing ? 'x' : 'pencil'} name={t(props.viewing ? 'close' : 'edit')} label={props.viewing ? undefined : t('backToEdit')} sfx="close" onClick={() => props.onClose()} />}
        <Tool icon="skip-back" name={t('start')} disabled={props.at === 0} onClick={() => step(0)} />
        <Tool icon="step-back" name={t('back')} disabled={props.at === 0} onClick={() => step(props.at - 1)} />
        <Tool icon="step-forward" name={t('next')} disabled={props.at >= props.moves} onClick={() => step(props.at + 1)} />
        <Tool icon={playing() ? 'pause' : 'play'} name={t(playing() ? 'pause' : 'play')} kind="gold" sfx={playing() ? 'off' : 'on'} ref={(el) => { play = el; }} onClick={toggle} />
      </div>
    </div>
  );
}
