// One level of Hive on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
// The level in play is kept on the device after every move (state/progress.ts) and comes back paused.
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { filterQuery } from '../../shared/LevelFilters';
import { jingle, setMusic, sfx, stopJingle, winScreenSounds } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { leftHanded } from '../../shared/prefs';
import { testing } from '../../sokoban/state/testing';
import { signInEnabled } from '../../shared/account';
import { now as today } from '../../shared/holiday';
import { formatDate } from '../../sokoban/dates';
import { localToday } from '../../sokoban/state/daily';
import { ResultsDialog } from './ResultsDialog';
import { cellOpened, levelWon } from '../achievements';
import { solve } from '../core/solver.js';
import { cappedLeft, guess, honeyLeft, isWon, newPlay, stepOf } from '../core/game.js';
import { APART, HIDDEN, RADIUS, TOGETHER, parse } from '../core/rules.js';
import { chargeTips, findTip, TIP_MAX, TIP_MS, tipsFor } from '../core/tips.js';
import { t } from '../i18n';
import type { HiveLevel } from '../levels';
import { Badges, clock, Pips, Stars, TipMark } from '../Stars';
import { progress } from '../state/progress';
import { save, starsFor } from '../state/save';
import { attachInput, gameKey } from './input';
import { createRenderer, reducedMotion } from './renderer.js';
import { HelpDialog } from './HelpDialog';
import { ModeTrack } from './ModeTrack';
import { PLAY_SOUNDS } from './sounds';

/** Where the way back leads: the campaign's levels by default. */
export type Back = { href: string; label: string };
const LEVELS_BACK = (): Back => ({ href: `/hive${filterQuery()}`, label: t('tabLevels') });

export function GameHeader(props: { title?: JSX.Element; back?: Back; action?: JSX.Element }) {
  const back = () => props.back ?? LEVELS_BACK();
  return (
    <header>
      <BackLink href={back().href} label={back().label} />
      <Show when={props.title} fallback={<h1>{t('title')}</h1>}>{props.title}</Show>
      <Show when={props.action} fallback={<span class="head-spacer" aria-hidden="true" />}>{props.action}</Show>
    </header>
  );
}

/** Plays what sounds.ts lists for a play event (sounds.test.ts checks every event has its line). */
function heard(e: keyof typeof PLAY_SOUNDS) {
  const r = PLAY_SOUNDS[e];
  if ('sfx' in r) sfx(r.sfx, { rate: r.rate });
}

function WinSounds(props: { stars: number; flawless: boolean; swift: boolean }) {
  onCleanup(winScreenSounds(props.stars, [...(props.flawless ? [{ optimal: false, stacked: false }] : []), ...(props.swift ? [{ optimal: true, stacked: true }] : [])], reducedMotion));
  return null;
}


/** The clue features a board shows (help cards are opened for the new ones). */
function featuresOn(board: ReturnType<typeof parse>, def: HiveLevel) {
  const f = new Set<string>();
  for (let c = 0; c < board.n; c++) {
    const m = board.mark[c];
    if (m === RADIUS) f.add('radius');
    if (m === TOGETHER) f.add('together');
    if (m === APART) f.add('apart');
    if (m === HIDDEN) f.add('hidden');
  }
  if (board.lines.length) f.add('line');
  if (board.lines.some((l: { mod: number }) => l.mod === TOGETHER || l.mod === APART)) f.add('lineRun');
  if (def.features?.includes('hole') && board.lines.some((l: { cell: number; dir: string }) => {
    const [x, y] = board.pos[l.cell], up = l.dir === 's' ? [x, y - 1] : l.dir === 'se' ? [x - 1, y - (x & 1 ? 0 : 1)] : [x + 1, y - (x & 1 ? 0 : 1)];
    // a gap inside the board behind the clue's edge: a hole (the board's edge is not)
    return up[0] >= 0 && up[1] >= 0 && up[0] < board.w && up[1] < board.h && board.idx[up[1] * board.w + up[0]] < 0 && board.lines.some((o: { cell: number; dir: string }) => o !== l && o.dir === l.dir);
  })) f.add('hole');
  if (board.patches?.length) f.add('patch');
  return ['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'].filter((k) => f.has(k));
}

/** The reveal log (owner's calibration of par): one entry per correct reveal, the time since the last and its step. */
const LOG = 'games.hive.timelog';
function logReveal(entry: Record<string, unknown>) {
  try {
    const log = JSON.parse(localStorage.getItem(LOG) || '[]');
    log.push(entry);
    localStorage.setItem(LOG, JSON.stringify(log.slice(-5000)));
  } catch { /* storage full or off */ }
}

type Win = { mistakes: number; seconds: number; stars: number; flawless: boolean; hadFlawless: boolean; swift: boolean; newBest: boolean; assisted: boolean };
type Tip = { cell: number; honey: boolean; from: string[]; total: boolean };

/** A cell as a symbol in the stats: a cap, or honey in its wax. */
function Hex(props: { kind: 'cap' | 'honey' }) {
  const pts = (r: number) => [0, 1, 2, 3, 4, 5].map((k) => `${12 + r * Math.cos((k * Math.PI) / 3)},${12 + r * Math.sin((k * Math.PI) / 3)}`).join(' ');
  return (
    <svg class={`i hex ${props.kind}`} viewBox="0 0 24 24" aria-hidden="true">
      <polygon points={pts(10.5)} class="wall" />
      <Show when={props.kind === 'honey'}><polygon points={pts(7)} class="fill" /></Show>
    </svg>
  );
}

/**
 * kind and num: what the header calls the level ("Level", "3 / 89"). onNext: what "Next level" does (none: no such
 * button). back: where the way back leads. builtBy: a level a player built (the Workshop): it counts for no achievement
 * (the Workshop's own count from its lists).
 */
export function Game(props: { def: HiveLevel; kind: string; num: string; onNext?: () => void; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player' }) {
  // a daily challenge: the players' results, when sign-in is set up
  const [results, setResults] = createSignal(false);
  const showResults = props.daily && signInEnabled() ? () => setResults(true) : undefined;
  const def = props.def;
  // room for each stat's widest value in this level (digits are equal-width, hive.css): a number that grows or shrinks
  // while playing never moves the bar or makes it wrap (on a phone a 0 is wider than a 1)
  const cells = def.rows.join('');
  const room = {
    caps: { 'min-width': `${String(cells.replace(/[^eh]/g, '').length).length}ch` },
    honey: { 'min-width': `${String(cells.replace(/[^hH]/g, '').length).length}ch` },
  };
  const clockRoom = () => ({ 'min-width': `${Math.max(clock(def.par).length, clock(shownSec()).length) - 0.4}ch` });
  const navigate = useNavigate();
  const board = parse(def);
  const kept = progress.load(def);
  let play = newPlay(board);
  if (kept && kept.open.length === board.n) { play.open = kept.open as typeof play.open; play.mistakes = kept.mistakes; }
  const [counts, setCounts] = createSignal({ mistakes: play.mistakes, caps: cappedLeft(board, play), honey: honeyLeft(board, play) });
  // the clock: ms counted while running; it starts with the first guess and stops while paused
  let ms = kept?.ms ?? 0, runningSince = -1;
  const [shownSec, setShownSec] = createSignal(Math.floor(ms / 1000));
  const [started, setStarted] = createSignal(!!kept);
  const [paused, setPaused] = createSignal(!!kept && !isWon(board, play)); // a level resumed opens paused
  const [mode, setMode] = createSignal<'honey' | 'empty'>('honey');
  // Tips (Hard and harder): one charges every TIP_MS of play, up to TIP_MAX held; a win after one is assisted (silver
  // stars, no badge, no best time). A restart is a fresh attempt: nothing held, nothing used. Testing mode: unlimited.
  const tipsOn = tipsFor(def.tier) || testing();
  const [tipHeld, setTipHeld] = createSignal(kept?.tips?.held ?? 0);
  let tipCharge = kept?.tips?.charge ?? 0, tipAt = ms; // the play time charged up to
  const [tipFill, setTipFill] = createSignal(tipCharge / TIP_MS);
  const [tipUsed, setTipUsed] = createSignal(kept?.tips?.used ?? false);
  const [tip, setTip] = createSignal<Tip | null>(null); // the tip given (it stays until its cell is opened)
  const [tipOn, setTipOn] = createSignal(false); // and whether it shows
  const [win, setWin] = createSignal<Win | null>(null);
  const [restartArmed, setRestartArmed] = createSignal(false);
  const feats = featuresOn(board, def);
  const fresh = feats.filter((f) => !save.seen(f));
  const [help, setHelp] = createSignal<{ basics: boolean; feats: string[]; review?: boolean } | null>(
    !save.seen('basic') ? { basics: true, feats } : fresh.length ? { basics: false, feats: fresh } : null,
  );
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, stats!: HTMLDivElement, bar!: HTMLDivElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let tickTimer = 0, restartTimer: ReturnType<typeof setTimeout> | undefined, winTimer = 0;
  // the solver's step for each cell, for the reveal log (worked out once, after the board shows)
  let steps: { level: number; depth?: number; chain?: number; pairs?: boolean; sets?: boolean }[] | null = null, stepAt: Int16Array | null = null;
  let lastReveal = -1;

  const elapsed = () => ms + (runningSince >= 0 ? performance.now() - runningSince : 0);
  /** Charges the tips with the play time since the last call. */
  function accrue() {
    if (!tipsOn) return;
    const e = elapsed(), r = chargeTips({ held: tipHeld(), charge: tipCharge }, e - tipAt);
    tipAt = e; tipCharge = r.charge;
    if (r.held > tipHeld()) { setTipHeld(r.held); heard('tipReady'); }
    setTipFill(r.held >= TIP_MAX ? 1 : r.charge / TIP_MS);
  }
  const showTip = (on: boolean) => { setTipOn(on); renderer?.setTip(on ? tip() : null); };
  function tipTapped() {
    if (done || win() || help()) return;
    if (tip()) { if (tipOn()) heard('tipHide'); else heard('tip'); showTip(!tipOn()); return; }
    if (tipHeld() <= 0 && !testing()) return;
    let found: Tip | null = null;
    try { found = findTip(board, play.open); } catch { /* no tip then */ }
    if (!found) return;
    if (paused()) pause(false);
    if (!testing()) setTipHeld(tipHeld() - 1);
    setTipUsed(true);
    setTip(found);
    heard('tip');
    showTip(true);
    keep();
  }
  const tipTitle = () => testing() ? t('tipUnlimited') : tip() && tipOn() ? t('tipHide')
    : `${t('tipHeld', { n: tipHeld(), max: TIP_MAX })} · ${tipHeld() >= TIP_MAX ? t('tipFull') : t('tipNext', { t: clock(Math.ceil((1 - tipFill()) * TIP_MS / 1000)) })}`;
  let done = false; // the level is won (the dialog comes a moment later)
  const blocked = () => done || !!win() || !!help() || paused();
  function run(on: boolean) {
    if (on && runningSince < 0) { runningSince = performance.now(); tickTimer = window.setInterval(() => { setShownSec(Math.floor(elapsed() / 1000)); accrue(); }, 250); }
    if (!on && runningSince >= 0) { accrue(); ms = elapsed(); runningSince = -1; clearInterval(tickTimer); setShownSec(Math.floor(ms / 1000)); }
  }
  /** Runs the clock when the level is under way and nothing stops it. */
  const sync = () => run(!done && started() && !paused() && !help() && document.visibilityState === 'visible');
  function pause(on: boolean) {
    if (done || !started()) return;
    setPaused(on);
    renderer?.setHidden(on);
    if (on) renderer?.clearHints();
    sync();
    keep(); // the time so far, kept (a reload or a closed tab runs no cleanup)
  }
  const keep = () => { if (started() && !done) progress.store(def, play, elapsed(), tipsOn ? { held: tipHeld(), charge: tipCharge, used: tipUsed() } : undefined); };
  const refresh = () => setCounts({ mistakes: play.mistakes, caps: cappedLeft(board, play), honey: honeyLeft(board, play) });

  function hintKey(h: ReturnType<NonNullable<typeof renderer>['hitAt']>) {
    return !h ? null : h.kind === 'line' ? 'l' + h.i : h.kind === 'patch' ? 'p' + h.i : h.kind === 'radius' ? 'r' + h.c : null;
  }

  function act(c: number, honey: boolean) {
    if (blocked()) return;
    if (!started()) { setStarted(true); lastReveal = performance.now(); }
    sync();
    const r = guess(board, play, c, honey);
    if (r === 'none') return;
    if (r === 'mistake') { heard('mistake'); renderer?.miss(c); }
    else {
      if (honey) heard('honey'); else heard('empty');
      if (!props.builtBy) cellOpened(honey);
      renderer?.reveal(c);
      if (tip()?.cell === c) { setTip(null); showTip(false); }
      const now = performance.now(), s = stepAt && stepAt[c] >= 0 ? steps![stepAt[c]] : null;
      logReveal({ level: def.id, ms: Math.round(now - lastReveal), step: stepAt?.[c] ?? -1, kind: s ? (s.level === 3 ? (s.depth! > 1 ? 'nested' : s.pairs ? 'trialPairs' : 'trial') : s.level === 2 ? (s.sets ? 'sets' : 'pair') : 'single') : null, chain: s?.chain, at: Date.now() });
      lastReveal = now;
    }
    refresh();
    if (isWon(board, play)) won();
    else keep();
  }

  /** Whether a clue's cells were lit this attempt (the In Your Head achievement). */
  let peeked = false;

  function won() {
    done = true;
    run(false);
    progress.clear(def.id);
    renderer?.clearHints();
    const seconds = Math.floor(ms / 1000); // as the clock shows it
    setTip(null); showTip(false);
    if (!props.builtBy) levelWon(play.mistakes, peeked);
    const r = save.recordWin(def, play.mistakes, seconds, !!props.daily && props.daily === localToday(today()), tipUsed());
    renderer?.celebrate();
    jingle('win', 0.1);
    const w: Win = { mistakes: play.mistakes, seconds, stars: r.stars, flawless: r.flawless, hadFlawless: r.hadFlawless, swift: r.swift, newBest: r.isBest && r.hadBest, assisted: tipUsed() };
    winTimer = window.setTimeout(() => setWin(w), reducedMotion ? 0 : 1100);
  }

  function restart() {
    stopJingle();
    heard('restart');
    clearTimeout(restartTimer); clearTimeout(winTimer);
    setRestartArmed(false);
    run(false);
    play = newPlay(board);
    done = false;
    ms = 0; setShownSec(0); peeked = false;
    tipAt = 0; tipCharge = 0; setTipFill(0); setTipHeld(0); setTipUsed(false); setTip(null); showTip(false);
    setStarted(false); setPaused(false); setWin(null);
    progress.clear(def.id);
    renderer?.setHidden(false);
    renderer?.clearHints();
    renderer?.calm();
    renderer?.load(play);
    refresh();
  }
  function restartTapped() {
    if (!started() || done || restartArmed()) { restart(); return; } // a level under way: a second press confirms
    setRestartArmed(true);
    restartTimer = setTimeout(() => setRestartArmed(false), 3000);
  }

  const closeHelp = () => { save.markSeen('basic'); for (const f of feats) save.markSeen(f); setHelp(null); sync(); };

  onMount(() => {
    setMusic('sokoban'); // a calm track (docs/audio.md: no new files without need)
    renderer = createRenderer(canvas, stage, board);
    renderer.load(play);
    if (paused()) renderer.setHidden(true, true); // a level resumed from its save opens with the curtain down
    setTimeout(() => { try { const s = solve(board); steps = s.steps; stepAt = stepOf(board, s); } catch { /* the log goes without steps */ } }, 300);
    const detach = attachInput(canvas, {
      tap: (x, y, button, type) => {
        if (blocked()) return;
        const h = renderer!.hitAt(x, y);
        if (h?.kind === 'tipArrow') { renderer!.focusTip(); return; }
        const key = hintKey(h);
        if (key) { renderer!.toggleHint(key); heard('hint'); peeked = true; return; }
        if (h?.kind !== 'cell') return;
        act(h.c, type === 'mouse' ? button === 0 : mode() === 'honey');
      },
      pan: (dx, dy) => { if (!paused()) renderer!.pan(dx, dy); },
      pinch: (x, y, f) => { if (!paused()) renderer!.zoomAt(x, y, f); },
      wheel: (x, y, f) => { if (!paused()) renderer!.zoomAt(x, y, f); },
      holdStart: (x, y) => { if (blocked()) return; const k = hintKey(renderer!.hitAt(x, y)); if (k) peeked = true; renderer!.setHeld(k); },
      holdEnd: () => renderer!.setHeld(null),
      key: (e) => {
        if (help()) { if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); closeHelp(); } return; }
        if (win() || done || !gameKey(e, () => !!document.querySelector('.overlay'))) return;
        e.preventDefault();
        switch (e.key) {
          case ' ': setMode(mode() === 'honey' ? 'empty' : 'honey'); heard('mode'); break;
          case 'p': case 'P': case 'Escape': pause(!paused()); break;
          case 'r': case 'R': restartTapped(); break;
        }
      },
    });
    const onMouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') { const r = canvas.getBoundingClientRect(); renderer?.setPointer(e.clientX - r.left, e.clientY - r.top); } };
    const onLeave = () => renderer?.setPointer(null, null);
    canvas.addEventListener('pointermove', onMouse);
    canvas.addEventListener('pointerleave', onLeave);
    // the page hidden or the window left: the level pauses itself (the board hidden too, so no free thinking time)
    const away = () => { if (document.visibilityState !== 'visible' || !document.hasFocus()) pause(true); else sync(); };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', away);
    window.addEventListener('pagehide', keep);
    // a desktop: the buttons go up beside the infos, as far right of them as the back link is left of them
    const wide = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 820px)');
    const placeBar = () => {
      const head = document.querySelector('.game header'), back = head?.querySelector('.back'), title = head?.querySelector('.level-head');
      if (!wide.matches || !head || !back || !title || !stats) { bar.style.left = bar.style.top = ''; return; }
      const b = back.getBoundingClientRect(), t1 = title.getBoundingClientRect(), t2 = stats.getBoundingClientRect(), h = head.getBoundingClientRect();
      const left = Math.min(t1.left, t2.left), right = Math.max(t1.right, t2.right);
      const x = Math.min(right + (left - b.right), window.innerWidth - bar.offsetWidth - 12);
      bar.style.left = `${Math.round(x)}px`;
      bar.style.top = `${Math.round(h.top + h.height / 2 - bar.offsetHeight / 2)}px`;
    };
    // a phone on its side: the stats stand in a column at the side; the board keeps clear of it
    const side = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 520px)');
    const clearStats = () => {
      if (!side.matches) { renderer?.setInsets(0, 0); return; }
      const s = stats.getBoundingClientRect(), g = stage.getBoundingClientRect();
      if (leftHanded()) renderer?.setInsets(0, g.right - s.left + 8); // left-handed: the column on the right
      else renderer?.setInsets(s.right - g.left + 8, 0);
    };
    const onLayout = () => { placeBar(); clearStats(); };
    const watch = new ResizeObserver(onLayout);
    watch.observe(document.body); watch.observe(stats); watch.observe(bar); watch.observe(stage);
    wide.addEventListener('change', placeBar);
    side.addEventListener('change', onLayout);
    onLayout();
    // left-handed: Pim and his ledge in the lower right corner, out of the way of the hand
    createEffect(on(leftHanded, (l) => { renderer?.setMirror(l); requestAnimationFrame(onLayout); })); // the column changes sides too
    sync();
    onCleanup(() => {
      watch.disconnect();
      wide.removeEventListener('change', placeBar);
      side.removeEventListener('change', onLayout);
      keep();
      run(false);
      stopJingle();
      detach();
      canvas.removeEventListener('pointermove', onMouse);
      canvas.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('blur', away);
      window.removeEventListener('pagehide', keep);
      clearTimeout(restartTimer); clearTimeout(winTimer);
      renderer!.destroy();
    });
  });

  const goal = () => (def.stars[1] === 0 ? t('goal0') : t('goal', { n: def.stars[1] }));

  return (
    <>
      <GameHeader back={props.back} action={showResults ? (
        <span class="head-actions">
          <button type="button" class="head-btn" title={t('resultsTitle')} aria-label={t('resultsTitle')} data-sfx="open" onClick={showResults}>
            <Icon name="podium" /> <span class="lbl">{t('results')}</span>
          </button>
        </span>
      ) : undefined} title={
        <div class="level-head">
          <h1 class="level-title"><span class="level-kind">{props.kind}</span> <span id="level-num">{props.num}</span></h1>
          <div class="level-facts">
            <span class="level-tier" data-tier={def.tier}>{t('label.' + def.label)} <span class="pips"><Pips tier={def.tier} /></span></span>
            <span id="goal" title={def.stars[1] === 0 ? t('goal0Title') : t('goalTitle', { n: def.stars[1] })}><Icon name="star" class="i star on" /> {goal()}</span>
          </div>
        </div>
      } />

      {/* symbols, not words, so it fits on one line (a phone puts the record above): the level's record, then the play
          now, its time against the time to beat (Swift: no mistake within it) */}
      <div class="hive-stats" ref={stats}>
        <div class="stats hive-record">
          <span title={t('bestTitle')}>
            <Icon name="trophy" /><span class="vh">{t('best')}</span> <b>{save.best(def.id) ?? '–'}</b>
            <Show when={save.best(def.id) != null}>
              <span class="stars small"><Stars n={save.starsOf(def)} assisted={save.assisted(def.id)} /><Badges flawless={save.flawless(def.id)} swift={save.swift(def.id)} /><Show when={save.assisted(def.id)}><TipMark /></Show></span>
            </Show>
            <Show when={save.bestTime(def.id) != null}>
              <span class="vh">{t('bestTime')}</span> <b class="clock">{clock(save.bestTime(def.id)!)}</b>
            </Show>
          </span>
        </div>
        <div class="stats">
          <span title={t('mistakes')}><Icon name="x" /><span class="vh">{t('mistakes')}</span> <b classList={{ low: counts().mistakes > def.stars[1] }}>{counts().mistakes}</b></span>
          <span title={t('caps')}><Hex kind="cap" /><span class="vh">{t('caps')}</span> <b style={room.caps}>{counts().caps}</b></span>
          <span title={t('honeyLeft')} classList={{ 'tip-cue': tipOn() && !!tip()?.total }}><Hex kind="honey" /><span class="vh">{t('honeyLeft')}</span> <b style={room.honey}>{counts().honey}</b></span>
          <span title={t('parTitle', { t: clock(def.par) })}>
            <Icon name="clock" /><span class="vh">{t('time')}</span> <b class="clock" style={clockRoom()} classList={{ over: shownSec() > def.par }}>{clock(shownSec())}</b>
            <span class="to-beat"><span aria-hidden="true">/</span><span class="vh">{t('toBeat')}</span> {clock(def.par)}</span>
          </span>
        </div>
      </div>

      <div id="stage" class="hive-stage" ref={stage} classList={{ paused: paused() }}>
        <canvas id="board" ref={canvas} />
        <Show when={paused()}>
          {/* centred by its wrapper: a button's own transform is the shared press effect */}
          <div class="hive-paused-at">
            <button type="button" class="hive-paused" data-sfx="toggle" onClick={() => pause(false)}>
              <Icon name="play" /><b>{t('paused')}</b><span>{t('pausedText')}</span>
            </button>
          </div>
        </Show>
      </div>

      <div class="playbar hive-bar" ref={bar} classList={{ 'left-handed': leftHanded() }}>
        <div class="groups">
          {/* help alone (a phone puts it up in the header's corner), pausing and restarting together, the tap's mode */}
          <div class="grp hive-help">
            <button type="button" data-sfx="open" aria-label={t('howTo')} onClick={() => { setHelp({ basics: true, feats, review: true }); sync(); }}><Icon name="help" /><span class="lbl">{t('help')}</span></button>
          </div>
          <div class="grp hive-play" data-sfx="none">
            <button type="button" data-sfx="toggle" disabled={!started() || !!win()} onClick={() => pause(!paused())} aria-pressed={paused()}>
              <Icon name={paused() ? 'play' : 'pause'} /><span class="lbl">{paused() ? t('resumeGame') : t('pause')}</span>
            </button>
            <button type="button" class="restart" classList={{ armed: restartArmed() }} onClick={restartTapped}>
              <Icon name="rotate-ccw" />
              <span class="lbl stack"><span aria-hidden={restartArmed()}>{t('restart')}</span><span aria-hidden={!restartArmed()}>{t('restartConfirm')}</span></span>
            </button>
            {/* tips: the count held, the next one's charge filling along the bottom */}
            <Show when={tipsOn}>
              <button type="button" class="tip-btn hive-tip" data-sfx="none" classList={{ on: tipOn(), full: tipHeld() >= TIP_MAX }} style={{ '--charge': tipFill() }}
                disabled={!!win() || (!tip() && tipHeld() <= 0 && !testing())} aria-pressed={tipOn()} title={tipTitle()} aria-label={`${t('tip')}: ${tipTitle()}`} onClick={tipTapped}>
                <Icon name="lightbulb" /><span class="lbl">{t('tip')}</span>
                <span class="tip-count" aria-hidden="true">{testing() ? '∞' : tipHeld()}</span>
              </button>
            </Show>
          </div>
          {/* what a tap says on a touch screen (a mouse has its two buttons); shown on every device, Space swaps */}
          <div class="grp hive-mode">
            {/* on: a tap says empty; its name says which it is now */}
            <button type="button" role="switch" class="hive-switch" data-sfx="toggle" aria-checked={mode() === 'empty'}
              aria-label={`${t('modeTitle')}: ${mode() === 'honey' ? t('modeHoney') : t('modeEmpty')}`}
              title={`${t('modeTitle')}: ${mode() === 'honey' ? t('modeHoney') : t('modeEmpty')}`}
              classList={{ empty: mode() === 'empty' }} onClick={() => setMode(mode() === 'honey' ? 'empty' : 'honey')}>
              <ModeTrack />
            </button>
          </div>
        </div>
      </div>

      <Show when={win()} keyed>
        {(w) => (
          <div class="overlay">
            <div class="dialog win-dialog" data-stars={w.stars}>
              <WinSounds stars={w.stars} flawless={w.flawless} swift={w.swift} />
              <h2 class="win-title">{t(w.swift ? 'win.swift' : w.flawless ? 'win.flawless' : 'win.' + w.stars)}</h2>
              <div class="win-rating">
                <div class="stars big"><Stars n={w.stars} assisted={w.assisted} /></div>
                <Show when={w.flawless}><div class="win-badge"><Icon name="badge-check" class="badge" label={t('flawless')} /></div></Show>
                <Show when={w.swift}><div class="win-badge optimal stacked"><Icon name="badge-star" class="badge optimal" label={t('swift')} /></div></Show>
              </div>
              <Show when={w.assisted}><div class="win-tip"><TipMark /> {t('assisted')}</div></Show>
              <div class="win-stats">
                <div class="stat" classList={{ ok: w.mistakes === 0 }}><b>{w.mistakes}</b><span>{t('mistakes')}</span></div>
                <div class="stat" classList={{ ok: starsFor(def, w.mistakes) === 3 }}><b>{def.stars[1]}</b><span>{t('for3')}</span></div>
                <div class="stat" classList={{ ok: w.seconds <= def.par }}><b>{clock(w.seconds)} / {clock(def.par)}</b><span>{t('timeTaken')} / {t('parTime')}</span></div>
              </div>
              <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
              <p>{w.swift ? t('win.textSwift') : w.flawless ? t('win.textFlawless', { t: clock(def.par) }) : w.stars < 3 ? t('win.textStars', { n: def.stars[1] }) : t('win.text3')}</p>
              <div class="row">
                <button type="button" onClick={() => navigate((props.back ?? LEVELS_BACK()).href)}><Icon name="arrow-left" /> {(props.back ?? LEVELS_BACK()).label}</button>
                <button type="button" data-sfx="none" onClick={restart}>{t('replay')}</button>
                <Show when={showResults}>{(open) => <button type="button" data-sfx="open" onClick={() => open()()}><Icon name="podium" /> {t('results')}</button>}</Show>
                <Show when={props.onNext}>{(next) => <button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={() => next()()}>{props.nextLabel ?? t('nextLevel')}</button>}</Show>
              </div>
            </div>
          </div>
        )}
      </Show>
      <Show when={results() && props.daily}>
        {(date) => <ResultsDialog date={date()} title={formatDate(date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} onClose={() => setResults(false)} />}
      </Show>
      <Show when={help()} keyed>
        {(h) => <HelpDialog basics={h.basics} feats={h.feats} review={h.review} onClose={closeHelp} />}
      </Show>
    </>
  );
}
