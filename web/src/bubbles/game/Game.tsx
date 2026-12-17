// One level of Bubbles on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { testing } from '../../sokoban/state/testing';
import { initialState, isWon, loadLevel, shoot, shotsLeft, starLimits, swapped } from '../core/engine.js';
import { t, tr } from '../i18n';
import type { BubbleLevel } from '../levels';
import { Flawless, Pips, Stars } from '../Stars';
import { save } from '../state/save';
import { createRenderer, reducedMotion, rowsAbove } from './renderer.js';

type State = ReturnType<typeof initialState>;
type Win = { left: number; stars: number; flawless: boolean; newBest: boolean };

export function GameHeader() {
  return (
    <header>
      <BackLink href="/bubbles" label={t('tabLevels')} />
      <h1>{t('title')}</h1>
      <span class="head-spacer" aria-hidden="true" />
    </header>
  );
}

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function Game(props: { def: BubbleLevel; index: number; list: BubbleLevel[] }) {
  const def = props.def;
  const navigate = useNavigate();
  const L = loadLevel(def);
  const [state, setState] = createSignal<State>(initialState(L));
  const [history, setHistory] = createSignal<State[]>([]);
  const [usedUndo, setUsedUndo] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [win, setWin] = createSignal<Win | null>(null);
  const [lost, setLost] = createSignal(false);
  const [help, setHelp] = createSignal(!save.seen('basic'));
  const [restartArmed, setRestartArmed] = createSignal(false);
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, leftEl!: HTMLElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let aim = 90;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;

  const last = props.index >= props.list.length - 1;
  const left = () => shotsLeft(L, state());
  const limits = starLimits(def);
  const blocked = () => busy() || !!win() || lost() || help();

  const hiddenText = (s: State) => { const n = rowsAbove(L, s); return n > 1 ? t('hidden', { n }) : n === 1 ? t('hidden1') : null; };
  function showState(s: State, animate = false) {
    setState(s);
    if (!animate) renderer?.load(s);
    renderer?.setHidden(hiddenText(s));
  }

  function setAim(deg: number) {
    aim = Math.min(171, Math.max(9, deg));
    renderer?.setAim(aim);
  }

  async function fire() {
    if (blocked()) return;
    const before = state();
    const shot = shoot(L, before, aim);
    if (!shot) return;
    setHistory([...history(), before]);
    setBusy(true);
    setState(shot.state); // the counters move at once
    bump();
    await renderer!.play(shot, shot.state);
    setBusy(false);
    showState(shot.state, true);
    if (isWon(shot.state)) won();
    else if (shotsLeft(L, shot.state) <= 0) setLost(true);
  }

  function swap() {
    if (blocked() || state().cur === state().next) return;
    const s = swapped(state());
    setState(s);
    renderer?.show(s);
  }

  function undo() {
    const h = history();
    if (!h.length || busy() || win()) return;
    setHistory(h.slice(0, -1));
    setUsedUndo(true);
    setLost(false);
    showState(h[h.length - 1]);
  }

  function restart() {
    clearTimeout(restartTimer);
    setRestartArmed(false);
    if (busy()) return;
    setHistory([]);
    setUsedUndo(false);
    setWin(null);
    setLost(false);
    showState(initialState(L));
  }
  function restartTapped() {
    if (!touchScreen() || !history().length || restartArmed()) { restart(); return; }
    setRestartArmed(true);
    restartTimer = setTimeout(() => setRestartArmed(false), 3000);
  }

  function won() {
    const r = save.recordWin(def, left(), usedUndo());
    setTimeout(() => setWin({ left: left(), stars: r.stars, flawless: r.flawless, newBest: r.isBest && r.hadBest }), reducedMotion ? 0 : 500);
  }

  const next = () => navigate(`/bubbles/level/${props.index + 2}`);
  const closeHelp = () => { save.markSeen('basic'); setHelp(false); };

  function bump() {
    leftEl.classList.remove('bump');
    void leftEl.offsetWidth; // restart the CSS animation
    leftEl.classList.add('bump');
  }

  onMount(() => {
    renderer = createRenderer(canvas, stage, L);
    showState(state());
    setAim(90);
    // Aiming: the mouse aims as it moves; a press (or a finger) aims while held and shoots on release. A press on the
    // small bubble swaps. Letting go below the cannon shoots nothing.
    let pressed: { swap: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      if (blocked() || e.button > 0) return;
      const p = renderer!.pointAt(e.clientX, e.clientY);
      pressed = { swap: p.swap };
      canvas.setPointerCapture?.(e.pointerId);
      if (!p.swap && p.deg != null) setAim(p.deg);
    };
    const onMove = (e: PointerEvent) => {
      if (blocked() || (e.pointerType !== 'mouse' && !pressed) || pressed?.swap) return;
      const p = renderer!.pointAt(e.clientX, e.clientY);
      if (p.deg != null && (!p.swap || pressed)) setAim(p.deg);
    };
    const onUp = (e: PointerEvent) => {
      const was = pressed;
      pressed = null;
      if (!was || blocked()) return;
      const p = renderer!.pointAt(e.clientX, e.clientY);
      if (was.swap) { if (p.swap) swap(); return; }
      if (!p.below) void fire();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return; }
      if (help()) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeHelp(); } return; }
      if (win() || lost()) return;
      const step = e.shiftKey ? 0.3 : 1.5;
      switch (e.key) {
        case 'ArrowLeft': case 'a': case 'A': e.preventDefault(); setAim(aim + step); break;
        case 'ArrowRight': case 'd': case 'D': e.preventDefault(); setAim(aim - step); break;
        case ' ': case 'Enter': case 'ArrowUp': case 'w': case 'W': e.preventDefault(); void fire(); break;
        case 's': case 'S': case 'x': case 'X': case 'Tab': e.preventDefault(); swap(); break;
        case 'z': case 'Z': case 'Backspace': e.preventDefault(); undo(); break;
        case 'r': case 'R': e.preventDefault(); restart(); break;
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', () => { pressed = null; });
    window.addEventListener('keydown', onKey);
    onCleanup(() => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(restartTimer);
      renderer!.destroy();
    });
  });

  const stars = () => save.starsOf(def);

  return (
    <>
      <GameHeader />
      <div class="stats">
        <span><span>{t('level')}</span> <b>{props.index + 1} / {props.list.length}</b></span>
        <span><span>{t('left')}</span> <b ref={leftEl} classList={{ low: left() <= 3 }}>{left()}</b></span>
        <span><span>{t('best')}</span> <b>{save.best(def.id) ?? '–'}</b>{' '}
          <span class="stars small">
            <Show when={save.best(def.id) != null}><Stars n={stars()} /><Flawless on={save.flawless(def.id)} /></Show>
          </span>
        </span>
      </div>
      <div class="meta">
        <span class="chip" data-tier={def.tier}>{tr('label.', def.label)} <span class="pips"><Pips tier={def.tier} /></span></span>
        <span id="goal" title={t('goalTitle', { n: limits.three })}><Icon name="star" class="i star on" /> {t('goal', { n: limits.three })}</span>
      </div>

      <div id="stage" class="bubbles-stage" ref={stage}><canvas id="board" ref={canvas} /></div>

      <div class="controls">
        <button type="button" disabled={!history().length || busy() || !!win()} onClick={undo}><Icon name="undo-2" /> <span>{t('undo')}</span></button>
        <button type="button" class="restart" classList={{ armed: restartArmed() }} onClick={restartTapped}>
          <Icon name="rotate-ccw" />{' '}
          <span class="stack"><span aria-hidden={restartArmed()}>{t('restart')}</span><span aria-hidden={!restartArmed()}>{t('restartConfirm')}</span></span>
        </button>
        <button type="button" title={t('swapTitle')} disabled={blocked() || state().cur === state().next || state().left === 0} onClick={swap}>
          <Icon name="shuffle" /><span class="lbl"> <span>{t('swap')}</span></span>
        </button>
        <button type="button" aria-label={t('howTo')} onClick={() => setHelp(true)}><Icon name="help" /><span class="lbl"> <span>{t('help')}</span></span></button>
        <button type="button" disabled={(!save.isDone(def) && !testing()) || last} onClick={next}><span>{t('next')}</span> <Icon name="arrow-right" /></button>
      </div>
      <p class="hint">{touchScreen() ? t('touchHint') : t('hint')}</p>

      <Show when={win()} keyed>
        {(w) => (
          <div class="overlay">
            <div class="dialog win-dialog" data-stars={w.stars}>
              <h2 class="win-title">{t(w.flawless ? 'win.flawless' : 'win.' + w.stars)}</h2>
              <div class="win-rating">
                <div class="stars big"><Stars n={w.stars} /></div>
                <Show when={w.flawless}><div class="win-badge"><Icon name="badge-check" class="badge" label={t('flawless')} /></div></Show>
              </div>
              <div class="win-stats">
                <div class="stat"><b>{w.left}</b><span>{t('winLeft')}</span></div>
                <div class="stat" classList={{ ok: w.stars === 3 }}><b>≥ {limits.three}</b><span>{t('for3')}</span></div>
              </div>
              <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
              <p>{w.flawless ? t('winTextFlawless') : w.stars === 3 ? t('winText3') : t('winTextStars', { n: limits.three })}</p>
              <div class="row">
                <button type="button" onClick={() => navigate('/bubbles')}><Icon name="arrow-left" /> {t('tabLevels')}</button>
                <button type="button" onClick={restart}>{t('replay')}</button>
                <Show when={!last}><button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={next}>{t('nextLevel')}</button></Show>
              </div>
            </div>
          </div>
        )}
      </Show>
      <Show when={lost()}>
        <div class="overlay">
          <div class="dialog">
            <h2>{t('lostTitle')}</h2>
            <p>{state().left === 1 ? t('lostText1') : t('lostText', { n: state().left })}</p>
            <div class="row">
              <button type="button" onClick={undo}><Icon name="undo-2" /> {t('undoLast')}</button>
              <button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={restart}><Icon name="rotate-ccw" /> {t('tryAgain')}</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={help()}>
        <div class="overlay">
          <div class="dialog bubbles-help">
            <h2>{t('tut.title')}</h2>
            <ul>{[1, 2, 3, 4, 5, 6].map((i) => <li>{t(`tut.${i}`)}</li>)}</ul>
            <p class="muted small">{touchScreen() ? t('touchHint') : t('hint')}</p>
            <div class="row"><button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={closeHelp}>{t('gotIt')}</button></div>
          </div>
        </div>
      </Show>
    </>
  );
}
