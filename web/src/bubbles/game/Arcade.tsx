// Zen and Rush on screen: a board without end (core/arcade.js). Zen keeps its board and counts points; Rush slides the
// board down from the first shot on, faster and faster, and the run ends when a bubble reaches the dashed line.
import { useNavigate } from '@solidjs/router';
import { useCameFrom } from '../../shared/BackLink';
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { leftHanded, setLeftHanded } from '../../sokoban/state/prefs';
import { arcadeLevel, boardRows, depth, FAST, grow, LOSE_ROW, newBoard, pointsFor, restoreBoard, rushLost, speedAt, travelAt, V0 } from '../core/arcade.js';
import { shoot, swapped } from '../core/engine.js';
import { lang, t } from '../i18n';
import { arcade, clock } from '../state/arcade';
import { save } from '../state/save';
import { GameHeader } from './Game';
import { attachInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';

export type Mode = 'zen' | 'rush';
type State = ReturnType<typeof newBoard>;
const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
const fmt = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

export function Arcade(props: { mode: Mode }) {
  const mode = props.mode, rush = mode === 'rush';
  const navigate = useNavigate();
  const cameFrom = useCameFrom();
  const saved = rush ? null : arcade.zenBoard();
  const seed = randomSeed();
  const L = arcadeLevel(mode, seed);
  const [state, setState] = createSignal<State>(saved ? restoreBoard(L, saved) : newBoard(L, seed));
  const [help, setHelp] = createSignal(!save.seen(mode));
  const [over, setOver] = createSignal<{ ms: number; best: boolean } | null>(null);
  // Rush: the clock (ms of play; it stands while the help is open or the page is hidden) and whether it runs yet
  const [ms, setMs] = createSignal(0);
  const [started, setStarted] = createSignal(false);
  // Rush: held down (the button or F), the clock runs FAST times as fast: for players faster than the slow start
  const [fast, setFast] = createSignal(false);
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, pointsEl!: HTMLElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let aim = 90;
  // shots made and shots landed: new rows are only added while no shot is on its way
  let shotNo = 0, landedNo = 0;

  const blocked = () => help() || !!over();
  const back = { href: `/bubbles#${mode}`, label: t(rush ? 'tabRush' : 'tabZen') };

  function setAim(deg: number) {
    aim = Math.min(171, Math.max(9, deg));
    renderer?.setAim(aim);
  }

  /** New rows on top when the screen is running out of them; the view follows without a jump. */
  function topUp() {
    const s = state();
    const g = grow(L, s);
    if (!g.moved && g.state.cur === s.cur && g.state.next === s.next) return;
    setState(g.state);
    renderer?.grew(g.state, g.moved);
  }

  function saveZen(s: State, points: number) {
    arcade.addZen(points, { rows: boardRows(L, s), rng: s.rng, wait: s.wait, seg: s.seg, cur: s.cur, next: s.next, shots: s.shots, points: s.points, tier: s.tier });
  }

  async function fire() {
    if (blocked()) return;
    if (landedNo === shotNo) topUp(); // a board cleared to the last bubble gets its new rows first
    const before = state();
    if (!before.cur) return;
    const shot = shoot(L, before, aim);
    if (!shot) return;
    const points = pointsFor(shot);
    const after = { ...shot.state, points: before.points + points };
    const no = ++shotNo;
    if (rush && !started()) startClock();
    setState(after);
    if (points) bump();
    if (!rush) saveZen(after, points);
    await renderer!.play({ ...shot, points }, after);
    if (no !== shotNo) return; // a newer shot came first
    landedNo = no;
    topUp();
  }

  function swap() {
    if (blocked() || state().cur === state().next) return;
    const s = swapped(state());
    setState(s);
    renderer?.swap(s);
  }

  function bump() {
    pointsEl.classList.remove('bump');
    void pointsEl.offsetWidth;
    pointsEl.classList.add('bump');
  }

  // ---- Rush: the clock moves the board ----
  let frame = 0, last = 0;
  function startClock() {
    setStarted(true);
    last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    const dt = Math.min(100, now - last); // a long pause (a hidden page) does not move the board at once
    last = now;
    if (!blocked() && !document.hidden) {
      const step = dt * (fast() ? FAST : 1);
      const t0 = ms() / 1000, t1 = (ms() + step) / 1000;
      setMs(ms() + step);
      const s = { ...state(), top: state().top - (travelAt(t1) - travelAt(t0)) };
      setState(s);
      renderer?.setView(s.top);
      if (landedNo === shotNo) topUp();
      if (rushLost(L, state())) { endRun(); return; }
    }
    frame = requestAnimationFrame(tick);
  }
  /** Fast-forward on (held down) or off; holding it before the first shot starts the clock. */
  function hold(on: boolean) {
    if (on && (blocked() || !rush)) return;
    setFast(on);
    if (on && !started()) startClock();
  }

  function endRun() {
    setFast(false);
    renderer?.setMood('shock');
    jingle('lose');
    cancelAnimationFrame(frame);
    const best = arcade.recordRush(Math.round(ms()));
    setTimeout(() => setOver({ ms: Math.round(ms()), best }), reducedMotion ? 0 : 400);
  }

  function restart() {
    stopJingle();
    if (state().shots) sfx('restart');
    setFast(false);
    cancelAnimationFrame(frame);
    shotNo++; landedNo = shotNo;
    setOver(null);
    setMs(0);
    setStarted(false);
    const s = newBoard(L, randomSeed());
    setState(s);
    renderer?.load(s);
    if (!rush) arcade.clearZenBoard();
  }
  function newZenBoard() {
    if (state().shots && !confirm(t('newBoardConfirm'))) return;
    restart();
  }

  const closeHelp = () => { save.markSeen(mode); setHelp(false); last = performance.now(); };

  onMount(() => {
    setMusic('bubbles');
    renderer = createRenderer(canvas, stage, L, rush ? { follow: false, loseRow: LOSE_ROW, depth: () => depth(L, state()) } : {});
    renderer.load(state());
    setAim(90);
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, aim: () => aim, setAim, fire: () => void fire(), swap,
      key: (e) => {
        if (help()) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeHelp(); } return true; }
        if (e.ctrlKey || e.metaKey || e.altKey || over()) return true;
        if ((e.key === 'r' || e.key === 'R') && rush) { e.preventDefault(); restart(); return true; }
        if ((e.key === 'f' || e.key === 'F') && rush) { e.preventDefault(); if (!e.repeat) hold(true); return true; }
        return false;
      },
    });
    const release = (e: KeyboardEvent) => { if (e.key === 'f' || e.key === 'F') hold(false); };
    const letGo = () => hold(false); // the page lost the focus: no key-up will come
    window.addEventListener('keyup', release);
    window.addEventListener('blur', letGo);
    onCleanup(() => { window.removeEventListener('keyup', release); window.removeEventListener('blur', letGo); });
    onCleanup(() => {
      stopJingle();
      detach();
      cancelAnimationFrame(frame);
      renderer!.destroy();
    });
  });

  const speed = () => (speedAt(ms() / 1000) / V0).toFixed(1);

  return (
    <>
      <GameHeader back={back} title={<div class="level-head"><h1 class="level-title"><span id="level-num">{t(rush ? 'rushStartTitle' : 'zenTitle')}</span></h1></div>} />
      <div class="stats">
        <Show when={rush} fallback={
          <>
            <span><span>{t('zenTotal')}</span> <b ref={pointsEl}>{fmt(arcade.zenTotal())}</b></span>
            <span><span>{t('zenRun')}</span> <b>{fmt(state().points)}</b></span>
          </>
        }>
          <span><span>{t('time')}</span> <b ref={pointsEl} class="clock">{clock(ms())}</b></span>
          <span><span>{t('speed')}</span> <b classList={{ fast: fast() }}>×{speed()}{fast() ? ` ▸▸` : ''}</b></span>
          <span><span>{t('best')}</span> <b>{arcade.rushBest() ? clock(arcade.rushBest()) : '–'}</b></span>
        </Show>
      </div>
      <div class="notes">
        <Show when={rush && !started() && !over()}><span class="above-note" role="status"><Icon name="zap" /> {t('rushStart')}</span></Show>
      </div>

      <div id="stage" class="bubbles-stage" ref={stage}><canvas id="board" ref={canvas} /></div>

      <div class="playbar" classList={{ 'left-handed': leftHanded() }}>
        <div class="groups">
          <div class="grp">
            <button type="button" data-sfx="open" aria-label={t('howTo')} onClick={() => setHelp(true)}><Icon name="help" /><span class="lbl">{t('help')}</span></button>
            <button type="button" data-sfx="none" title={t('swapTitle')} disabled={blocked() || state().cur === state().next} onClick={swap}>
              <Icon name="shuffle" /><span class="lbl">{t('swap')}</span>
            </button>
          </div>
          <div class="grp">
            <Show when={rush} fallback={
              <button type="button" data-sfx="none" onClick={newZenBoard}><Icon name="plus" /><span class="lbl">{t('newBoard')}</span></button>
            }>
              <button type="button" class="fast-forward" classList={{ held: fast() }} title={t('fastTitle')} aria-pressed={fast()}
                disabled={!!over()} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* no such pointer */ } hold(true); }}
                onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onLostPointerCapture={() => hold(false)}
                onContextMenu={(e) => e.preventDefault()}>
                <Icon name="step-forward" /><span class="lbl">{t('fast')}</span>
              </button>
              <button type="button" data-sfx="none" onClick={restart}><Icon name="rotate-ccw" /><span class="lbl">{t('restart')}</span></button>
            </Show>
          </div>
        </div>
      </div>
      <p class="hint">{touchScreen() ? t('touchHint') : t(rush ? 'hintRush' : 'hintZen')}</p>

      <Show when={over()} keyed>
        {(o) => (
          <div class="overlay">
            <div class="dialog win-dialog">
              <h2 class="win-title">{o.best ? t('rushNewBest') : t('rushOver')}</h2>
              <div class="win-stats">
                <div class="stat"><b>{clock(o.ms)}</b><span>{t('rushTime')}</span></div>
                <div class="stat" classList={{ ok: o.best }}><b>{clock(arcade.rushBest())}</b><span>{t('rushBest')}</span></div>
              </div>
              <div class="row">
                <button type="button" onClick={() => navigate(back.href)}><Icon name="arrow-left" /> {back.label}</button>
                <button type="button" onClick={() => navigate('/leaderboard#bubbles-rush', { state: cameFrom() })}><Icon name="podium" /> {t('leaderboard')}</button>
                <button type="button" data-sfx="none" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={restart}>{t('rushAgain')}</button>
              </div>
            </div>
          </div>
        )}
      </Show>
      <Show when={help()}>
        <div class="overlay">
          <div class="dialog bubbles-help">
            <h2>{t(rush ? 'rushStartTitle' : 'zenTitle')}</h2>
            <ul>
              <li>{t(`${mode}.help`)}</li>
              <li>{rush ? t('rushRules') : t('zenRules')}</li>
              {[1, 2, 3].map((i) => <li>{t(`tut.${i}`)}</li>)}
            </ul>
            <p class="muted small">{touchScreen() ? t('touchHint') : t(rush ? 'hintRush' : 'hintZen')}</p>
            <label class="switch">
              <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
              <span>{t('leftHanded')}</span>
            </label>
            <div class="row"><button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={closeHelp}>{t('gotIt')}</button></div>
          </div>
        </div>
      </Show>
    </>
  );
}
