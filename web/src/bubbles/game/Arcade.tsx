// Zen and Rush on screen: a board without end (core/arcade.js). Zen keeps its board and counts points; Rush slides the
// board down from the first shot on, faster and faster, and the run ends when a bubble reaches the dashed line.
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { loadBoards } from '../../leaderboard/LeaderboardPage';
import { signInEnabled } from '../../shared/account';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { playLayout } from '../../shared/layout';
import type { LevelPage } from '../../shared/page';
import { place } from '../../shared/play/Others';
import { OverLevel } from '../../shared/play/OverLevel';
import { PlayFrame, Tool, Value } from '../../shared/play/PlayFrame';
import { WinDialog, WinLine } from '../../shared/play/WinDialog';
import { leftHanded } from '../../shared/prefs';
import { flushScores } from '../../shared/scores';
import { overlayOpen } from '../../shared/ui/overlay';
import { ask } from '../../shared/ui/Question';
import { arcadeLevel, boardRows, depth, FAST, grow, LOSE_ROW, newBoard, pointsFor, restoreBoard, rushLost, speedAt, travelAt, V0 } from '../core/arcade.js';
import { shoot, swapped } from '../core/engine.js';
import { lang, t } from '../i18n';
import { arcade, clock } from '../state/arcade';
import { save } from '../state/save';
import { Board, useBoard } from './Board';
import { HelpDialog } from './HelpDialog';
import { attachInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';

export type Mode = 'zen' | 'rush';
type State = ReturnType<typeof newBoard>;
const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
const fmt = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

export function Arcade(props: { mode: Mode }) {
  const mode = props.mode, rush = mode === 'rush';
  const saved = rush ? null : arcade.zenBoard();
  const seed = randomSeed();
  const L = arcadeLevel(mode, seed);
  const [state, setState] = createSignal<State>(saved ? restoreBoard(L, saved) : newBoard(L, seed));
  const [help, setHelp] = createSignal<{ basics: boolean; review?: boolean } | null>(save.seen(mode) ? null : { basics: !save.seen('basic') });
  const [menu, setMenu] = createSignal(false), [page, setPage] = createSignal<LevelPage | null>(null);
  const [over, setOver] = createSignal<{ ms: number; best: boolean; before: number } | null>(null);
  // the player's place on Rush's board, once it is known
  const [rank, setRank] = createSignal(0);
  // Rush: the clock (ms of play; it stands while anything lies over the board or the page is hidden) and whether it runs yet
  const [ms, setMs] = createSignal(0);
  const [started, setStarted] = createSignal(false);
  // Rush: held down (the button or F), the clock runs FAST times as fast: for players faster than the slow start
  const [fast, setFast] = createSignal(false);
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement;
  const board = useBoard();
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let aim = 90;
  // shots made and shots landed: new rows are only added while no shot is on its way
  let shotNo = 0, landedNo = 0;

  const blocked = () => !!help() || !!over() || overlayOpen();
  const back = { href: `/bubbles#${mode}`, label: t(rush ? 'rushTitle' : 'zenTitle') };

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
    if (blocked() || ended) return;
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

  // ---- Rush: the clock moves the board ----
  let frame = 0, last = 0;
  function startClock() {
    setStarted(true);
    last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(100, now - last)); // a long pause (a hidden page) does not move the board at once; a frame's time may lie before the start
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
    if (on && (blocked() || ended || !rush)) return;
    setFast(on);
    if (on && !started()) startClock();
  }

  /** the run is over (its dialog comes a moment later) */
  let ended = false, overTimer = 0;
  function endRun() {
    setFast(false);
    ended = true;
    renderer?.setMood('shock');
    jingle('lose');
    cancelAnimationFrame(frame);
    const before = arcade.rushBest(), best = arcade.recordRush(Math.round(ms()));
    overTimer = window.setTimeout(() => setOver({ ms: Math.round(ms()), best, before }), reducedMotion ? 0 : 400);
    if (signInEnabled()) void flushScores().then(loadBoards).then((all) => setRank(all.find((b) => b.game === 'bubbles' && b.mode === 'rush')?.me?.rank ?? 0)).catch(() => {});
  }

  function restart() {
    stopJingle();
    clearTimeout(overTimer);
    ended = false;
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
  async function newZenBoard() {
    if (state().shots && !(await ask({ title: t('newBoardAsk'), text: t('newBoardText'), yes: t('newBoard'), yesIcon: 'plus', no: t('keepPlaying') }))) return;
    restart();
  }

  const closeHelp = () => { save.markSeen(mode); save.markSeen('basic'); setHelp(null); };

  onMount(() => {
    setMusic('bubbles');
    renderer = createRenderer(canvas, stage, L, rush ? { ...board.opts, follow: false, loseRow: LOSE_ROW, depth: () => depth(L, state()) } : board.opts);
    renderer.load(state());
    setAim(90);
    createEffect(on(leftHanded, () => renderer!.dress(), { defer: true }));
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, aim: () => aim, setAim, fire: () => void fire(), swap,
      key: (e) => {
        if (help() || overlayOpen()) return true;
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
      shotNo++; // nothing comes after a shot still on its way
      stopJingle();
      clearTimeout(overTimer);
      detach();
      cancelAnimationFrame(frame);
      renderer!.destroy();
    });
  });

  const speed = () => `×${((speedAt(ms() / 1000) / V0) * (fast() ? FAST : 1)).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  const title = t(rush ? 'rushTitle' : 'zenTitle'), best = () => (arcade.rushBest() ? clock(arcade.rushBest()) : '–');
  /** a phone and a tablet on its side have a row of its own for what runs, the others one line for all */
  const row = () => playLayout() === 'phone' || playLayout() === 'phone-side';
  const Run = () => <><Value value={clock(ms())} usual="0:00" label={`${t('time')}: ${clock(ms())}`} /><Value name={t('speed')} value={speed()} usual="×1.8" /></>;
  const Points = () => <><Value name={t('zenTotal')} value={fmt(arcade.zenTotal())} usual="00,000" /><Value name={t('zenRun')} value={fmt(state().points)} usual="0,000" /></>;
  const Best = () => <Value name={t('best')} value={best()} usual="0:00" />;

  return (
    <PlayFrame back={back} level={{ name: title, by: t(rush ? 'rushSub' : 'zenSub') }}
      values={rush ? <><Show when={!row()}><Run /></Show><Best /></> : row() ? undefined : <Points />}
      meter={row() ? <div class={`ui-values ${rush ? '' : 'ui-values-two'}`.trim()}>{rush ? <Run /> : <Points />}</div> : undefined}
      bar={rush ? <Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={restart} /> : <Tool icon="plus" name={t('newBoard')} onClick={() => void newZenBoard()} />}
      tools={rush ? <Tool icon="step-forward" name={t('fast')} label={`${t('fast')}: ${t('fastTitle')}`} keys="F" kind="gold" sfx="none" pressed={fast()} disabled={!!over()} onHold={hold} /> : undefined}
      menuOpen={menu()} onMenu={setMenu}
      menu={{
        goals: rush ? [{ text: t('rushBest'), value: best() }] : [{ text: t('zenTotal'), value: fmt(arcade.zenTotal()) }, { text: t('zenRun'), value: fmt(state().points) }],
        restart: rush ? { onRestart: restart, sure: () => started() && !over() } : { name: t('newBoard'), icon: 'plus', onRestart: () => void newZenBoard(), sure: () => false },
        help: () => setHelp({ basics: true, review: true }), resume: t('keepPlaying'), onApp: setPage,
      }}>
      <Board size={board.size()} stage={(el) => { stage = el; }} canvas={(el) => { canvas = el; }} ms={rush ? Math.round(ms()) : undefined} canSwap={!help() && !over() && state().cur !== state().next} onSwap={swap}>
        <Show when={rush && !started() && !over()}><div class="bubbles-start" role="status"><Icon name="zap" class="ui-i" />{t('rushStart')}</div></Show>
      </Board>

      <Show when={over()} keyed>{(o) => (
        <WinDialog title={o.best ? t('rushNewBest') : t('rushOver')} big={clock(o.ms)} best={o.best} confetti="bubble" back={back} again={restart} againName={t('rushAgain')}
          text={!o.best ? t('rushWas', { t: clock(o.before) }) : !o.before ? t('rushFirst') : t('rushBetter', { t: clock(Math.max(1000, o.ms - o.before)) })}
          line={signInEnabled() ? <WinLine name={t('leaderboard')} value={rank() ? place(rank()) : ''} onClick={() => setPage('leaderboard')} /> : undefined} />
      )}</Show>
      <Show when={page()}>{(p) => <OverLevel page={p()} game={`bubbles-${mode}`} unsaved={() => rush && started() && !over()} onClose={() => { setPage(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>{(h) => <HelpDialog mode={mode} basics={h.basics} feats={[]} review={h.review} onClose={closeHelp} />}</Show>
    </PlayFrame>
  );
}
