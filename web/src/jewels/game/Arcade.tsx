// The modes on screen: a run without a level (core/arcade.js). Zen adds up its points, the others end
// and count the best run; every board but Rush's is kept on the device and goes on next time.
// A move is worked out as it is shown, bit by bit (core/arcade.js stepRun). One made meanwhile joins at once, and its jewels
// change places at once; what it clears comes with the next bit.
// The points count, and the board is kept, once all is still, or when the player leaves.
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { fmtTime, myRank } from '../../leaderboard/boards';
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
import { overlayOpen } from '../../shared/ui/overlay';
import { ask } from '../../shared/ui/Question';
import { moveDone } from '../achievements';
import { t } from '../arcade-strings';
import { digLeft, highestLantern, joinRun, MODES, multiplier, newRun, packRun, runOver, rushTick, stepRun, shortestFuse, unpackRun } from '../core/arcade.js';
import { movable } from '../core/cells.js';
import { cellsOf, isSpark } from '../core/engine.js';
import { tip } from '../core/solver.js';
import { fmt } from '../i18n';
import type { Move } from '../levels';
import { arcade, type Mode, type SavedRun } from '../state/arcade';
import { save } from '../state/save';
import { Board, useBoard } from './Board';
import { HelpDialog } from './HelpDialog';
import { attachInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';

type Run = ReturnType<typeof newRun>;
const fresh = (mode: Mode): Run => newRun(mode, Math.floor(Math.random() * 2 ** 31));
/** What a mode's help has to explain beside its own rules. */
const featuresOf = (mode: Mode) => ({ whirl: ['turn', 'fuse', 'specials'], dig: ['stone', 'treasure', 'specials'] } as Partial<Record<Mode, string[]>>)[mode] ?? ['specials'];
/** Rush: from here on each second is heard, in ms. */
const HURRY_MS = 5000;

function begin(mode: Mode): Run {
  const kept = arcade.board(mode), run = kept && unpackRun(kept);
  if (kept && !run) console.warn(`Jewels: the kept ${mode} board cannot be read, a new one starts`, kept);
  return run ?? fresh(mode);
}

export function Arcade(props: { mode: Mode }) {
  const mode = props.mode, rush = mode === 'rush', zen = mode === 'zen', whirl = mode === 'whirl';
  const [run, setRun] = createSignal<Run>(begin(mode));
  const feats = featuresOf(mode), unseen = feats.filter((f) => !save.seen(f));
  const [help, setHelp] = createSignal<{ basics: boolean; feats: string[]; review?: boolean } | null>(
    save.seen(mode) ? null : { basics: !save.seen('basic') && !MODES.some((m: string) => save.seen(m)), feats: unseen });
  const [menu, setMenu] = createSignal(false), [page, setPage] = createSignal<LevelPage | null>(null);
  const [over, setOver] = createSignal<{ points: number; best: boolean; before: number } | null>(null);
  /** the player's place on the mode's board, once it is known */
  const [rank, setRank] = createSignal(0);
  const [started, setStarted] = createSignal(false); // Rush: whether the clock runs yet
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement;
  const board = useBoard();
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let moveNo = 0; // what is shown of a move may be cut short by a new run
  let ended = false, timer = 0;
  /** Moves that have joined since the last bit: what they clear comes with the next. */
  let joined: Move[] = [];
  /** Moves that cannot join yet (two special jewels go off alone), each with the jewels it is meant for. */
  let waiting: { move: Move; cells: number[] }[] = [];
  /** Of the move under way: its steps, how many moves it is, the points before it. */
  let steps: NonNullable<ReturnType<typeof stepRun>>['step'][] = [], moves = 0, before = run().points;
  /** The run has ended, but not been told yet: what is shown comes first. */
  let end: ReturnType<typeof finish> | null = null;
  let wantTip = false;
  /** The board as this page has put it into the store, or found it there. */
  let stored: SavedRun | null = arcade.board(mode) && unpackRun(arcade.board(mode)) ? { ...arcade.board(mode)! } : null;

  const blocked = () => ended || !!help() || !!over() || overlayOpen();
  const back = { href: `/jewels#${mode}`, label: t(mode) };

  function refuse(m: Move) {
    if (m.kind === 'swap' && [m.a, m.b].every((i) => movable(run().state.cells[i]!))) renderer!.refuse(m.a, m.b); else sfx('bump');
  }
  const holdWaiting = () => renderer!.hold(waiting.flatMap((w) => cellsOf(run().L, w.move)));
  /** A move becomes part of the run; false when it is not allowed. */
  function join(m: Move) {
    const after = joinRun(run(), m);
    if (!after) { refuse(m); return false; }
    if (!moves) before = run().points;
    moves++;
    joined.push(m);
    setRun(after);
    return true;
  }
  /** Set when a move that has joined goes off alone. */
  let alone = false;
  async function move(m: Move) {
    if (blocked()) return;
    const cells = cellsOf(run().L, m);
    if (renderer!.playing()) {
      if (!cells.every((i) => renderer!.resting(i))) { sfx('bump'); return; }
      const spark = isSpark(run().state, m);
      if (alone || waiting.length || (spark && joined.length)) {
        if (!joinRun(run(), m)) { refuse(m); return; }
        waiting.push({ move: m, cells: cells.map((i) => run().state.cells[i]!) });
        holdWaiting();
      } else if (join(m)) { alone = spark; renderer!.join(m); }
      return;
    }
    joined = []; waiting = []; alone = false;
    if (!join(m)) return;
    const no = ++moveNo;
    wantTip = false;
    if (rush && !started()) startClock();
    await renderer!.run(() => (no === moveNo ? next() : null));
    if (no !== moveNo) return;
    if (end) showEnd(end); else if (wantTip) showTip();
  }

  /** The next bit to show: the moves made meanwhile, then what comes of them and of what was under way. Null: all is still. */
  function next() {
    while (waiting.length && !ended && !alone) {
      const { move: m, cells } = waiting[0]!, at = cellsOf(run().L, m), spark = isSpark(run().state, m);
      if (joined.length && (spark || at.some((i) => joined.some((o) => cellsOf(run().L, o).includes(i))))) break;
      waiting.shift();
      if (at.some((i, k) => run().state.cells[i] !== cells[k])) { sfx('bump'); continue; } // its jewels have gone meanwhile
      if (join(m)) alone = spark;
    }
    holdWaiting();
    const r = run(), now = joined;
    joined = []; alone = false;
    if (!r.live) return null;
    const { factor } = r.live as { factor: number }, s = stepRun(r);
    if (s.step) steps.push(s.step);
    setRun(s.run);
    if (!s.run.live) settled();
    return { moves: now, step: s.step, shuffled: s.shuffled, state: s.run.state, factor };
  }
  /** All is still: the points count, and the board is kept, whether it has all been shown or not. */
  function settled() {
    const r = run(), earned = r.points - before;
    moveDone({ steps: steps as never }, moves);
    steps = []; moves = 0;
    if (rush ? ended : runOver(r)) { end = finish(); return; }
    if (rush) return;
    stored = packRun(r);
    if (zen) arcade.add('zen', earned, { ...stored }); else arcade.keep(mode, { ...stored }); // (a copy: the store changes the one it has)
  }

  /** The run is over: its points count. */
  function finish() {
    ended = true;
    const points = run().points, before = arcade.best(mode);
    if (!rush) { stored = null; arcade.keep(mode, null); }
    const end = { points, before, best: arcade.record(mode, points) };
    if (signInEnabled()) void myRank('jewels', mode).then(setRank);
    return end;
  }
  function showEnd(end: ReturnType<typeof finish>) {
    renderer!.setMood('shock');
    if (run().state.fused) sfx('blast');
    jingle('lose', run().state.fused ? 0.4 : 0);
    timer = window.setTimeout(() => setOver(end), reducedMotion ? 0 : 900);
  }

  // ---- Rush: the clock. It stands while anything lies over the board or the page is hidden. ----
  // Ten times a second: it shows whole seconds, and a loop at the screen's rate would cost a phone power.
  const TICK_MS = 100;
  let clock = 0, last = 0;
  function startClock() {
    setStarted(true);
    last = performance.now();
    clock = window.setTimeout(tick, TICK_MS);
  }
  function tick() {
    const now = performance.now(), dt = Math.min(500, now - last); // a long pause does not count at once
    last = now;
    if (!blocked() && !document.hidden) {
      const was = run().left, next = rushTick(run(), dt);
      setRun(next);
      if (next.left < HURRY_MS && Math.ceil(next.left / 1000) < Math.ceil(was / 1000) && next.left > 0) sfx('click', { rate: 1.3 });
      if (runOver(next)) {
        // no more moves, but what is under way goes on and counts
        ended = true;
        waiting = [];
        holdWaiting();
        if (!next.live) end = finish();
        if (!renderer!.playing()) showEnd(end!);
        return;
      }
    }
    clock = window.setTimeout(tick, TICK_MS);
  }

  /** A Rush run that is given up counts with the points it has, like the others'. */
  const giveUp = () => { renderer?.finish(); if (rush && started() && !ended) arcade.record(mode, run().points); };
  function restart() {
    giveUp();
    const done = ended;
    ended = true; // what goes from the store now is this run
    if (!rush && !done) { stored = null; arcade.keep(mode, null); }
    show(done ? begin(mode) : fresh(mode)); // after an end, a kept board is a run another tab has under way
  }
  /** `quiet`: the run came from another tab. */
  function show(next: Run, quiet = false) {
    stopJingle();
    clearTimeout(timer);
    clearTimeout(clock);
    if (run().state.moves && !quiet) sfx('restart');
    moveNo++;
    ended = false; end = null; waiting = []; joined = []; alone = false; steps = []; moves = 0; wantTip = false;
    setOver(null); setStarted(false); setRank(0);
    setRun(next);
    if (!rush) { const kept = arcade.board(mode); stored = kept && { ...kept }; }
    renderer!.load(run().state);
  }
  /** Asks first while a run is under way; a run that is given up counts with the points it has. */
  async function again() {
    if (run().state.moves && !over()) {
      const words = zen ? { title: t('newBoardAsk'), text: t('newBoardText'), yes: t('newBoard') } : { title: t('newRunAsk'), text: t('newRunText'), yes: t('newRun') };
      if (!(await ask({ ...words, yesIcon: 'plus', no: t('keepPlaying') }))) return;
      renderer!.finish();
      if (!zen && !ended) arcade.record(mode, run().points);
    }
    restart();
  }
  /** A tip is for a board that is still: until then it waits. */
  const showTip = () => { if (blocked()) return; wantTip = renderer!.playing(); if (!wantTip) renderer!.hint(tip(run().L, run().state)); };
  const closeHelp = () => { for (const f of [mode, ...help()!.feats]) save.markSeen(f); setHelp(null); };

  onMount(() => {
    setMusic(zen ? 'jewels-zen' : rush ? 'jewels-rush' : 'jewels');
    renderer = createRenderer(canvas, stage, run().L, board.opts);
    renderer.load(run().state);
    createEffect(on(leftHanded, () => renderer!.dress(), { defer: true }));
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, size: run().L, movable: (i) => renderer!.resting(i) && movable(run().state.cells[i]!), move: (m) => void move(m),
      key: (e) => {
        if (help() || overlayOpen() || e.ctrlKey || e.metaKey || e.altKey || over()) return true;
        if (rush && (e.key === 'r' || e.key === 'R')) { e.preventDefault(); restart(); return true; }
        if (!rush && (e.key === 't' || e.key === 'T')) { e.preventDefault(); showTip(); return true; }
        return false;
      },
    });
    // the same run in another tab went on there, or ended: go on from it, not over it
    createEffect(on(() => { const kept = arcade.board(mode); return kept && { ...kept }; }, (kept) => {
      if (ended) return;
      if (!kept) { if (stored) show(fresh(mode), true); return; }
      // (while a move is under way the store still has the board before it)
      if (stored && (Object.keys(stored) as (keyof SavedRun)[]).every((k) => kept[k] === stored![k])) return;
      const next = unpackRun(kept);
      if (next) show(next, true);
    }, { defer: true }));
    window.addEventListener('pagehide', giveUp);
    // a page out of sight draws nothing and may never come back: what is under way counts now
    const onHide = () => { if (document.hidden) renderer!.finish(); };
    document.addEventListener('visibilitychange', onHide);
    onCleanup(() => {
      window.removeEventListener('pagehide', giveUp);
      document.removeEventListener('visibilitychange', onHide);
      giveUp();
      moveNo++;
      stopJingle();
      clearTimeout(timer);
      clearTimeout(clock);
      detach();
      renderer!.destroy();
    });
  });

  const best = () => (arcade.best(mode) ? fmt(arcade.best(mode)) : '–');
  /** a phone has a row of its own for what runs, the others one line for all; on its side, and on an upright tablet, there is no room for the best (More says it) */
  const row = () => playLayout() === 'phone' || playLayout() === 'phone-side';
  const factor = () => { const n = multiplier(run()); return { short: t('factor', { n }), says: t('times', { n }) }; };
  const Times = () => <Value value={factor().short} usual="×8" label={factor().says} />;
  const Points = () => <Value name={t('points')} value={fmt(run().points)} usual="00,000" />;
  /** What runs out, in moves: the shortest fuse, the highest lantern's way to the top, Dig's moves. `none`: what there is to say without any. */
  const Danger = (p: { word: string; none?: string; left: number }) => (
    <Value name={t(p.word)} value={p.left || !p.none ? String(p.left) : '–'} usual="22" label={p.left ? t(p.left === 1 ? `${p.word}Label1` : `${p.word}Label`, { n: p.left }) : t(p.none ?? `${p.word}Label`, { n: 0 })} alert={(p.left > 0 || !p.none) && p.left <= 3} />
  );
  const Now = () => {
    if (zen) return <><Value name={t('total')} value={fmt(arcade.total('zen'))} usual="00,000" /><Value name={t('board')} value={fmt(run().points)} usual="0,000" /></>;
    if (whirl) return <><Points /><Danger word="fuse" none="noFuse" left={shortestFuse(run())} /></>;
    if (mode === 'dig') return <><Danger word="moves" left={digLeft(run())} /><Points /><Value name={t('depth')} value={String(run().state.depth)} usual="22" sub={factor().short} label={`${t('depthLabel', { n: run().state.depth })}. ${factor().says}`} /></>;
    if (mode === 'lanterns') return <><Danger word="room" none="noLantern" left={highestLantern(run())} /><Points /><Times /></>;
    const left = () => fmtTime(Math.ceil(run().left / 1000) * 1000);
    return <><Show when={rush}><Value value={left()} usual="0:00" label={`${t('time')}: ${left()}`} alert={run().left <= 10_000} /></Show><Points /><Times /></>;
  };
  const Best = () => <Value name={t('best')} value={best()} usual="00,000" />;

  return (
    <PlayFrame back={back} level={{ name: t(mode), by: t(`${mode}.sub`) }}
      values={zen ? (row() ? undefined : <Now />) : <><Show when={!row()}><Now /></Show><Show when={playLayout() !== 'phone-side' && playLayout() !== 'tablet'}><Best /></Show></>}
      meter={row() ? <div class={`ui-values ${zen ? 'ui-values-two' : ''}`.trim()}><Now /></div> : undefined}
      bar={rush ? <Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={restart} /> : <Tool icon="plus" name={t(zen ? 'newBoard' : 'newRun')} onClick={() => void again()} />}
      tools={rush ? undefined : <Tool icon="lightbulb" name={t('tip')} label={t('tipLabel')} keys="T" sfx="none" disabled={!!over()} onClick={showTip} />}
      menuOpen={menu()} onMenu={setMenu}
      menu={{
        goals: zen ? [{ text: t('total'), value: fmt(arcade.total('zen')) }, { text: t('board'), value: fmt(run().points) }] : [{ text: t('yourBest'), value: best() }],
        restart: rush ? { onRestart: restart, sure: () => started() && !over() } : { name: t(zen ? 'newBoard' : 'newRun'), icon: 'plus', onRestart: () => void again(), sure: () => false },
        help: () => setHelp({ basics: true, feats, review: true }), resume: t('keepPlaying'), onApp: setPage,
        state: () => ({ ...packRun(run()), over: !!over() }),
      }}>
      <Board size={board.size()} label={t('boardLabel')} stage={(el) => { stage = el; }} canvas={(el) => { canvas = el; }}
        over={<Show when={rush && !started() && !over()}><div class="ui-play-start" role="status"><Icon name="zap" class="ui-i" />{t('first')}</div></Show>} />

      <Show when={over()} keyed>{(o) => (
        <WinDialog title={t(o.best ? 'newBest' : `over.${mode}`)} big={fmt(o.points)} best={o.best} confetti="jewel" back={back} again={restart} againName={t('again')}
          text={!o.best ? t('was', { n: fmt(o.before) }) : !o.before ? t('wasFirst') : t('better', { n: fmt(o.points - o.before) })}
          line={signInEnabled() ? <WinLine name={t('leaderboard')} value={rank() ? place(rank()) : ''} onClick={() => setPage('leaderboard')} /> : undefined} />
      )}</Show>
      <Show when={page()}>{(p) => <OverLevel page={p()} game={`jewels-${mode}`} unsaved={() => rush && started() && !over()} onClose={() => { setPage(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>{(h) => <HelpDialog mode={mode} basics={h.basics} feats={h.feats} review={h.review} turn={whirl} onClose={closeHelp} />}</Show>
    </PlayFrame>
  );
}
