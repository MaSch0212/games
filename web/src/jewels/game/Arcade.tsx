// The modes on screen: a run without a level (core/arcade.js). Zen adds up its points, the others end
// and count the best run; every board but Rush's is kept on the device and goes on next time.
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
import { digLeft, highestLantern, MODES, multiplier, newRun, packRun, playRun, runOver, rushTick, shortestFuse, unpackRun } from '../core/arcade.js';
import { movable } from '../core/cells.js';
import { tip } from '../core/solver.js';
import { fmt } from '../i18n';
import type { Move } from '../levels';
import { arcade, type Mode } from '../state/arcade';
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
  /** The run as it is on screen: the points follow a move once it has been shown. */
  const [seen, setSeen] = createSignal<Run>(run());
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
  let moveNo = 0; // what is shown of a move may be cut short by the next one or by the end of the run
  let ended = false, timer = 0;

  const blocked = () => ended || !!help() || !!over() || overlayOpen();
  const back = { href: `/jewels#${mode}`, label: t(mode) };

  async function move(m: Move) {
    if (blocked()) return;
    const before = run(), r = playRun(before, m);
    if (!r) {
      if (m.kind === 'swap' && [m.a, m.b].every((i) => movable(before.state.cells[i]!))) void renderer!.refuse(m.a, m.b); else sfx('bump');
      return;
    }
    const no = ++moveNo;
    if (rush && !started()) startClock();
    setRun(r.run);
    moveDone(r.result);
    // the points count from here on, not once they have been shown: the player may leave before that
    const end = !rush && runOver(r.run) ? finish() : null;
    if (zen) arcade.add('zen', r.points, packRun(r.run)); else if (!rush && !end) arcade.keep(mode, packRun(r.run));
    await renderer!.play(r.result, m, multiplier(before));
    if (no !== moveNo) return;
    setSeen(r.run);
    if (end) showEnd(end);
  }

  /** The run is over: its points count. */
  function finish() {
    ended = true;
    const points = run().points, before = arcade.best(mode);
    if (!rush) arcade.keep(mode, null);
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
        moveNo++;
        renderer!.finish();
        setSeen(next);
        showEnd(finish());
        return;
      }
    }
    clock = window.setTimeout(tick, TICK_MS);
  }

  /** A Rush run that is given up counts with the points it has, like the others'. */
  const giveUp = () => { if (rush && started() && !ended) arcade.record(mode, run().points); };
  function restart() {
    giveUp();
    const done = ended;
    ended = true; // what goes from the store now is this run
    if (!rush && !done) arcade.keep(mode, null);
    show(done ? begin(mode) : fresh(mode)); // after an end, a kept board is a run another tab has under way
  }
  function show(next: Run) {
    stopJingle();
    clearTimeout(timer);
    clearTimeout(clock);
    if (run().state.moves) sfx('restart');
    moveNo++;
    ended = false;
    setOver(null); setStarted(false); setRank(0);
    setRun(next); setSeen(next);
    renderer!.load(run().state);
  }
  /** Asks first while a run is under way; a run that is given up counts with the points it has. */
  async function again() {
    if (run().state.moves && !over()) {
      const words = zen ? { title: t('newBoardAsk'), text: t('newBoardText'), yes: t('newBoard') } : { title: t('newRunAsk'), text: t('newRunText'), yes: t('newRun') };
      if (!(await ask({ ...words, yesIcon: 'plus', no: t('keepPlaying') }))) return;
      if (!zen) arcade.record(mode, run().points);
    }
    restart();
  }
  const showTip = () => { if (!blocked()) { renderer!.finish(); renderer!.hint(tip(run().L, run().state)); } };
  const closeHelp = () => { for (const f of [mode, ...help()!.feats]) save.markSeen(f); setHelp(null); };

  onMount(() => {
    setMusic(zen ? 'jewels-zen' : rush ? 'jewels-rush' : 'jewels');
    renderer = createRenderer(canvas, stage, run().L, board.opts);
    renderer.load(run().state);
    createEffect(on(leftHanded, () => renderer!.dress(), { defer: true }));
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, size: run().L, movable: (i) => movable(run().state.cells[i]!), move: (m) => void move(m),
      key: (e) => {
        if (help() || overlayOpen() || e.ctrlKey || e.metaKey || e.altKey || over()) return true;
        if (rush && (e.key === 'r' || e.key === 'R')) { e.preventDefault(); restart(); return true; }
        if (!rush && (e.key === 't' || e.key === 'T')) { e.preventDefault(); showTip(); return true; }
        return false;
      },
    });
    // the same run in another tab went on there, or ended: go on from it, not over it
    createEffect(on(() => { const kept = arcade.board(mode); return kept && { ...kept }; }, (kept) => {
      if (!ended && !kept && run().state.moves) { show(fresh(mode)); return; }
      const mine = packRun(run()), next = !ended && kept && (Object.keys(mine) as (keyof typeof mine)[]).some((k) => kept[k] !== mine[k]) && unpackRun(kept);
      if (!next) return;
      moveNo++;
      setRun(next); setSeen(next);
      renderer!.load(next.state);
    }, { defer: true }));
    window.addEventListener('pagehide', giveUp);
    onCleanup(() => {
      window.removeEventListener('pagehide', giveUp);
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
  const factor = () => { const n = multiplier(rush ? run() : seen()); return { short: t('factor', { n }), says: t('times', { n }) }; };
  const Times = () => <Value value={factor().short} usual="×8" label={factor().says} />;
  const Points = () => <Value name={t('points')} value={fmt(seen().points)} usual="00,000" />;
  /** What runs out, in moves: the shortest fuse, the highest lantern's way to the top, Dig's moves. `none`: what there is to say without any. */
  const Danger = (p: { word: string; none?: string; left: number }) => (
    <Value name={t(p.word)} value={p.left || !p.none ? String(p.left) : '–'} usual="22" label={p.left ? t(p.left === 1 ? `${p.word}Label1` : `${p.word}Label`, { n: p.left }) : t(p.none ?? `${p.word}Label`, { n: 0 })} alert={(p.left > 0 || !p.none) && p.left <= 3} />
  );
  const Now = () => {
    if (zen) return <><Value name={t('total')} value={fmt(arcade.total('zen'))} usual="00,000" /><Value name={t('board')} value={fmt(seen().points)} usual="0,000" /></>;
    if (whirl) return <><Points /><Danger word="fuse" none="noFuse" left={shortestFuse(seen())} /></>;
    if (mode === 'dig') return <><Danger word="moves" left={digLeft(seen())} /><Points /><Value name={t('depth')} value={String(seen().state.depth)} usual="22" sub={factor().short} label={`${t('depthLabel', { n: seen().state.depth })}. ${factor().says}`} /></>;
    if (mode === 'lanterns') return <><Danger word="room" none="noLantern" left={highestLantern(seen())} /><Points /><Times /></>;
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
        goals: zen ? [{ text: t('total'), value: fmt(arcade.total('zen')) }, { text: t('board'), value: fmt(seen().points) }] : [{ text: t('yourBest'), value: best() }],
        restart: rush ? { onRestart: restart, sure: () => started() && !over() } : { name: t(zen ? 'newBoard' : 'newRun'), icon: 'plus', onRestart: () => void again(), sure: () => false },
        help: () => setHelp({ basics: true, feats, review: true }), resume: t('keepPlaying'), onApp: setPage,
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
