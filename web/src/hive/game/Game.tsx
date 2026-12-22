// One level of Hive on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
// The level in play is kept on the device after every move (state/progress.ts) and comes back paused.
import { closesHelp } from '../../shared/dialog-keys';
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { filterQuery } from '../../shared/LevelFilters';
import { jingle, setMusic, sfx, stopJingle, winScreenSounds } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { HeadActions, type HeadAction } from '../../shared/HeadActions';
import { mine } from '../state/mine';
import { leftHanded } from '../../shared/prefs';
import { testing } from '../../crates/state/testing';
import { signInEnabled } from '../../shared/account';
import { now as today } from '../../shared/holiday';
import { formatDate } from '../../crates/dates';
import { localToday } from '../../crates/state/daily';
import { ResultsDialog } from './ResultsDialog';
import { cellOpened, levelWon } from '../achievements';
import { solve } from '../core/solver.js';
import { cappedLeft, guess, honeyLeft, isWon, newPlay, stepOf } from '../core/game.js';
import { parse } from '../core/rules.js';
import { chargeTips, explain, findTip, techniquesOf, TIP_MAX, tipMs, tipVariant, guideVariant } from '../core/tips.js';
import { t } from '../i18n';
import { markOf, type HiveLevel } from '../levels';
import { Badges, clock, Pips, Stars, TipMark } from '../Stars';
import { progress } from '../state/progress';
import { save, starsFor } from '../state/save';
import { attachInput, gameKey, hintKeyOf } from './input';
import { createRenderer, reducedMotion } from './renderer.js';
import { featuresOn } from './features-on';
import { HelpDialog } from './HelpDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import { GUIDE_ALL, exampleKey, examplesFor, guideCard, taughtTechs } from './guide-scenes.js';
import { tipCluesText, wrongLine } from './tip-clues';
import { ModeTrack } from './ModeTrack';
import { PLAY_SOUNDS } from './sounds';

/** What is new in a level, counted in words: "2 kinds of clue and 1 solving technique". */
function muchWhat(clues: number, techs: number) {
  const n = (kind: 'clues' | 'techs', k: number) => (k ? t(`much.${kind}${k === 1 ? '1' : 'N'}`, { n: k }) : '');
  const a = n('clues', clues), b = n('techs', techs);
  return a && b ? t('much.and', { a, b }) : a || b;
}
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


/**
 * The reveal log (owner's calibration of par): one entry per correct reveal, the time since the last and its step (its
 * grade on the solver's ladder and its technique).
 */
const LOG = 'games.hive.timelog';
function logReveal(entry: Record<string, unknown>) {
  try {
    const log = JSON.parse(localStorage.getItem(LOG) || '[]');
    log.push(entry);
    localStorage.setItem(LOG, JSON.stringify(log.slice(-5000)));
  } catch { /* storage full or off */ }
}

type Win = { mistakes: number; seconds: number; stars: number; flawless: boolean; hadFlawless: boolean; swift: boolean; newBest: boolean; assisted: boolean };
// (`cells`: a tip of several cells that only together lead on, each with its own clues; `cell` is the first of them)
type Tip = { cell: number; honey: boolean; from: string[]; total: boolean; tech: string; dead?: boolean; cells?: { cell: number; honey: boolean; from: string[]; tech: string }[] };
/** A mistake explained: the cell, what it holds, and the clues in view the move went against (none: `tech` null). */
type Wrong = { cell: number; honey: boolean; from: string[]; total: boolean; tech: string | null };

/** A cell as a symbol in the stats: a cap. */
function Hex(props: { kind: 'cap' }) {
  const pts = (r: number) => [0, 1, 2, 3, 4, 5].map((k) => `${12 + r * Math.cos((k * Math.PI) / 3)},${12 + r * Math.sin((k * Math.PI) / 3)}`).join(' ');
  return (
    <svg class={`i hex ${props.kind}`} viewBox="0 0 24 24" aria-hidden="true">
      <polygon points={pts(10.5)} class="wall" />
    </svg>
  );
}

/**
 * kind and num: what the header calls the level ("Level", "3 / 89"). onNext: what "Next level" does (none: no such
 * button). back: where the way back leads. builtBy: a level a player built (the Workshop): it counts for no achievement
 * (the Workshop's own count from its lists). campaign: a level of the campaign, which teaches: it never asks whether
 * the player would rather learn there first.
 */
export function Game(props: { def: HiveLevel; kind: string; num: string; onNext?: () => void; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean }) {
  // a daily challenge: the players' results, when sign-in is set up
  const [results, setResults] = createSignal(false);
  const showResults = props.daily && signInEnabled() ? () => setResults(true) : undefined;
  const def = props.def;
  // room for each stat's widest value in this level (digits are equal-width, hive.css): a number that grows or shrinks
  // while playing never moves the bar or makes it wrap (on a phone a 0 is wider than a 1)
  const cells = def.rows.join('');
  const room = {
    caps: { 'min-width': `${String(cells.replace(/[^eh]/g, '').length).length}ch` },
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
  // Tips (every level): one charges every TIP_MS of play (about 60 % of the par), up to TIP_MAX held; a win after one is
  // assisted (silver stars, no badge, no best time). A restart is a fresh attempt: nothing held, nothing used. Testing
  // mode: unlimited.
  const TIP_MS = tipMs(def.par);
  const [tipHeld, setTipHeld] = createSignal(kept?.tips?.held ?? 0);
  let tipCharge = kept?.tips?.charge ?? 0, tipAt = ms; // the play time charged up to
  const [tipFill, setTipFill] = createSignal(tipCharge / TIP_MS);
  const [tipUsed, setTipUsed] = createSignal(kept?.tips?.used ?? false);
  const [tip, setTip] = createSignal<Tip | null>(null); // the tip given (it stays until its cell is opened)
  const [tipOn, setTipOn] = createSignal(false); // and whether it shows
  const [win, setWin] = createSignal<Win | null>(null);
  const [restartArmed, setRestartArmed] = createSignal(false);
  // the honey total gets its card on the first level that needs it (never an Easy one: generator.js limitsFor)
  const feats = [...featuresOn(board, def), ...(solve(board, { useTotal: false }).solved ? [] : ['total'])];
  const fresh = feats.filter((f) => !save.seen(f));
  // and the solving techniques the level asks for, each with the variations that come up: their worked examples, as
  // far as the player has not been shown them, follow the new clues in the same dialog
  const examples = examplesFor(techniquesOf(board), (key: string) => save.seen(key));
  const taught = () => (testing() ? [...GUIDE_ALL] : taughtTechs((key: string) => save.seen(key)));
  // outside the campaign, a level that brings three new things or more (kinds of clue, techniques) asks first whether
  // the player would rather learn them there (not a level of their own making)
  const newTechs = new Set(examples.map((e: { tech: string }) => e.tech).filter((tech: string) => !taught().includes(tech))).size;
  const much = !props.campaign && props.builtBy !== 'me' && fresh.length + newTechs >= MUCH
    ? { what: muchWhat(fresh.length, newTechs), leave: () => navigate(LEVELS_BACK().href) } : undefined;
  type Help = { basics: boolean; feats: string[]; examples?: { tech: string; id: string }[]; much?: Much; review?: boolean; at?: { tech: string; variant?: string | null } };
  const [help, setHelp] = createSignal<Help | null>(
    !save.seen('basic') ? { basics: true, feats, examples, much } : fresh.length || examples.length ? { basics: false, feats: fresh, examples, much } : null,
  );
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, stats!: HTMLDivElement, bar!: HTMLDivElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let tickTimer = 0, restartTimer: ReturnType<typeof setTimeout> | undefined, winTimer = 0;
  // the solver's step for each cell, for the reveal log (worked out once, after the board shows)
  let steps: { level: number; grade?: number; tech?: string; depth?: number; chain?: number; pairs?: boolean; sets?: boolean }[] | null = null, stepAt: Int16Array | null = null;
  let lastReveal = -1;

  const elapsed = () => ms + (runningSince >= 0 ? performance.now() - runningSince : 0);
  /** Charges the tips with the play time since the last call. */
  function accrue() {
    const e = elapsed(), r = chargeTips({ held: tipHeld(), charge: tipCharge }, e - tipAt, TIP_MS);
    tipAt = e; tipCharge = r.charge;
    if (r.held > tipHeld()) { setTipHeld(r.held); heard('tipReady'); }
    setTipFill(r.held >= TIP_MAX ? 1 : r.charge / TIP_MS);
  }
  // the tip's note lies over the top of the board, or over its bottom when the tip's cell is up there
  const [tipLow, setTipLow] = createSignal(false);
  // a mistake explained: the clues the move went against, rimmed in red, until the next move or its Hide button. It
  // shows in the tip's place (the board draws one of them), and the tip comes back after it
  const [wrong, setWrong] = createSignal<Wrong | null>(null);
  const showTip = (on: boolean) => { setTipOn(on); if (!wrong()) renderer?.setTip(on ? tip() : null); if (on) setTipLow(!!renderer?.tipNearTop(96)); };
  const showWrong = (w: Wrong | null) => {
    if (!w && !wrong()) return;
    setWrong(w);
    renderer?.setTip(w ? { ...w, wrong: true } : tipOn() ? tip() : null);
    if (w || tipOn()) setTipLow(!!renderer?.tipNearTop(96));
  };
  function tipTapped() {
    if (done || win() || help()) return;
    showWrong(null);
    if (tip()) { if (tipOn()) heard('tipHide'); else heard('tip'); showTip(!tipOn()); return; }
    if (tipHeld() <= 0 && !testing()) return;
    let found: Tip | null = null;
    try { found = findTip(board, play.open, { top: def.tier }); } catch { /* no tip then */ }
    if (!found) return;
    if (paused()) pause(false);
    // (a tip nothing follows from is not used up; the win still counts as helped)
    if (!testing() && !found.dead) setTipHeld(tipHeld() - 1);
    setTipUsed(true);
    setTip(found);
    heard('tip');
    showTip(true);
    keep();
  }
  /** A tip's words: its technique and the variation of it (as the guide names its example), then what to look for. */
  const tipLine = (tp: Tip) => {
    const variant = tipVariant(board, play.open, tp);
    return variant
      ? <><b>{t(`tech.${tp.tech}.name`)}: {t(`guide.${tp.tech}.${variant}`)}</b> {t(`tech.${tp.tech}.tip.${variant}`)}</>
      : <><b>{t(`tech.${tp.tech}.name`)}</b> {t(`tech.${tp.tech}.tip`)}</>;
  };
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
  const keep = () => { if (started() && !done) progress.store(def, play, elapsed(), { held: tipHeld(), charge: tipCharge, used: tipUsed() }); };
  const refresh = () => setCounts({ mistakes: play.mistakes, caps: cappedLeft(board, play), honey: honeyLeft(board, play) });

  const hintKey = (h: ReturnType<NonNullable<typeof renderer>['hitAt']>) => hintKeyOf(board, h);

  function act(c: number, honey: boolean) {
    if (blocked()) return;
    if (!started()) { setStarted(true); lastReveal = performance.now(); }
    sync();
    const r = guess(board, play, c, honey);
    if (r === 'none') return;
    showWrong(null);
    if (r === 'mistake') {
      heard('mistake'); renderer?.miss(c);
      try { showWrong(explain(board, play.open, c)); } catch { /* the shake alone then */ }
    } else {
      if (honey) heard('honey'); else heard('empty');
      if (!props.builtBy) cellOpened(honey);
      renderer?.reveal(c);
      const tp = tip();
      const tipped = !!tp && (tp.cell === c || !!tp.cells?.some((x) => x.cell === c));
      // a tip of several cells stays for those still capped, with their clues
      const rest = tipped ? (tp!.cells ?? []).filter((x) => x.cell !== c) : [];
      if (rest.length) {
        setTip({ ...tp!, ...rest[0], from: [...new Set(rest.flatMap((x) => x.from))], cells: rest.length > 1 ? rest : undefined });
        if (tipOn()) showTip(true);
      } else if (tipped) { setTip(null); showTip(false); }
      const now = performance.now(), s = stepAt && stepAt[c] >= 0 ? steps![stepAt[c]] : null;
      logReveal({ level: def.id, ms: Math.round(now - lastReveal), step: stepAt?.[c] ?? -1, tipped, grade: s?.grade, kind: s ? s.tech ?? (s.level === 3 ? (s.depth! > 1 ? 'nested' : s.pairs ? 'trialPairs' : 'trial') : s.level === 2 ? (s.sets ? 'sets' : 'pair') : 'single') : null, chain: s?.chain, at: Date.now() });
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
    showWrong(null); setTip(null); showTip(false);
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
    tipAt = 0; tipCharge = 0; setTipFill(0); setTipHeld(0); setTipUsed(false); showWrong(null); setTip(null); showTip(false);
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

  const closeHelp = () => {
    const review = help()?.review;
    save.markSeen('basic');
    for (const f of feats) save.markSeen(f);
    if (!review) for (const e of examples) save.markSeen(exampleKey(e.tech, e.id));
    setHelp(null);
    sync();
  };
  // (from a tip or a mistake explained: the help at the example of its own variation, told from the board as it stands)
  const openGuide = (tech: string, of: { cell: number; honey: boolean; from: string[] }) => {
    // (one that is none of its variations opens the technique's first example)
    const variant = guideVariant(tipVariant(board, play.open, { ...of, tech }), tech);
    if (variant) save.markSeen(exampleKey(tech, variant)); // (a technique not taught yet is in the help from here on)
    setHelp({ basics: true, feats, review: true, at: { tech, variant } });
    sync();
  };

  onMount(() => {
    setMusic('crates'); // a calm track (docs/audio.md: no new files without need)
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
        if (help()) { if (closesHelp(e) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); closeHelp(); } return; }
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
    // a desktop: the bar up in the header, just before its right corner (Help and what the level offers), which keeps
    // room for it (--lead) and folds into More sooner
    const placeBar = () => {
      const head = document.querySelector<HTMLElement>('.game header'), corner = head?.querySelector('.head-actions');
      if (!wide.matches || !head || !corner) { bar.style.left = bar.style.top = ''; head?.style.removeProperty('--lead'); return; }
      head.style.setProperty('--lead', `${bar.offsetWidth + 12}px`);
      const c = corner.getBoundingClientRect(), h = head.getBoundingClientRect();
      bar.style.left = `${Math.round(c.left)}px`;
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
    const corner = document.querySelector('.game header .head-actions');
    if (corner) watch.observe(corner);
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

  const openHelp = () => { setHelp({ basics: true, feats, review: true }); sync(); };
  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  /** the copy's name: the level as the header names it, without the campaign's count */
  const copyName = () => (props.builtBy ? props.num : `${props.kind} ${props.num.replace(/ \/ \d+$/, '')}`);
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: copyName() }), def, undefined, true);
    navigate(`/hive/editor/${copy.id}`);
  }
  /** The header's corner: Help, and before it the daily's results and, once won, a copy to edit */
  const headActions = (): HeadAction[] => [
    ...(showResults ? [{ icon: 'podium', label: t('results'), title: t('resultsTitle'), sfx: 'open', onClick: showResults }] : []),
    ...(canEdit() ? [{ icon: 'pencil', label: t('editCopyBtn'), title: t('editCopyTitle'), onClick: openInEditor }] : []),
  ];

  return (
    <>
      <GameHeader back={props.back} action={<HeadActions help={{ icon: 'help', label: t('help'), title: t('howTo'), sfx: 'open', onClick: openHelp }} actions={headActions()} more={t('more')} />} title={
        <div class="level-head">
          <h1 class="level-title"><span class="level-kind">{props.kind}</span> <span id="level-num">{props.num}</span></h1>
          <div class="level-facts">
            <span class="level-tier" data-tier={def.tier} data-mark={markOf(def)}>{t('label.' + def.label)} <span class="pips"><Pips tier={def.tier} mark={def.label} /></span></span>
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
          {/* the honey left is on the board, over Pim (renderer.js); read out here */}
          <span class="vh" aria-live="polite">{t('honeyLeft')} {counts().honey}</span>
          <span title={t('parTitle', { t: clock(def.par) })}>
            <Icon name="clock" /><span class="vh">{t('time')}</span> <b class="clock" style={clockRoom()} classList={{ over: shownSec() > def.par }}>{clock(shownSec())}</b>
            <span class="to-beat"><span aria-hidden="true">/</span><span class="vh">{t('toBeat')}</span> {clock(def.par)}</span>
          </span>
        </div>
      </div>

      <div id="stage" class="hive-stage" ref={stage} classList={{ paused: paused() }}>
        <canvas id="board" ref={canvas} />
        {/* the tip in words: its technique and how to think, with the way to its card in the strategy guide */}
        {/* a mistake in words: what the cap holds and why, with the clues it went against counted by kind */}
        <Show when={!paused() ? wrong() : null} keyed>
          {(w) => (
            <div class="hive-tip-note wrong" classList={{ low: tipLow() }} role="status">
              <Icon name="x" />
              <p>
                <b>{t(w.honey ? 'wrong.honey' : 'wrong.empty')}</b> {t(wrongLine(w))}
                <Show when={tipCluesText(board, w)}>{(list) => <small>{t('wrong.from', { list: list() })}</small>}</Show>
              </p>
              <div class="hive-tip-acts">
                <Show when={w.tech && guideCard(w.tech)}><button type="button" data-sfx="open" onClick={() => openGuide(w.tech!, w)}>{t('guide.how')}</button></Show>
                <button type="button" data-sfx="close" onClick={() => showWrong(null)}>{t('wrong.hide')}</button>
              </div>
            </div>
          )}
        </Show>
        <Show when={!wrong() && tipOn() && !paused() ? tip() : null} keyed>
          {(tp) => (
            <div class="hive-tip-note" classList={{ low: tipLow() }} role="status">
              <Icon name="lightbulb" />
              <p>
                <Show when={tp.cells} fallback={tipLine(tp)}>
                  <b>{t('tip.several.name')}</b> {t('tip.several.tip')}
                </Show>
                <Show when={tp.dead}><em>{t(testing() ? 'tip.dead.testing' : 'tip.dead')}</em></Show>
                {/* which clues those are: a clue's own cells light up with it, so the note counts them by kind */}
                <Show when={tipCluesText(board, tp)}>{(list) => <small>{t('tip.from', { list: list() })}</small>}</Show>
              </p>
              {/* (a step no card explains, a trial on a level made before the ladder, has no way to one) */}
              <Show when={guideCard(tp.tech)}><button type="button" data-sfx="open" onClick={() => openGuide(tp.tech, tp)}>{t('guide.how')}</button></Show>
            </div>
          )}
        </Show>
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
          {/* pausing and restarting together, the tap's mode (Help is up in the header's corner) */}
          <div class="grp hive-play" data-sfx="none">
            <button type="button" data-sfx="toggle" disabled={!started() || !!win()} onClick={() => pause(!paused())} aria-pressed={paused()}>
              <Icon name={paused() ? 'play' : 'pause'} /><span class="lbl">{paused() ? t('resumeGame') : t('pause')}</span>
            </button>
            <button type="button" class="restart" classList={{ armed: restartArmed() }} onClick={restartTapped}>
              <Icon name="rotate-ccw" />
              <span class="lbl stack"><span aria-hidden={restartArmed()}>{t('restart')}</span><span aria-hidden={!restartArmed()}>{t('restartConfirm')}</span></span>
            </button>
            {/* tips: the count held, the next one's charge filling along the bottom */}
            <button type="button" class="tip-btn hive-tip" data-sfx="none" classList={{ on: tipOn(), full: tipHeld() >= TIP_MAX }} style={{ '--charge': tipFill() }}
              disabled={!!win() || (!tip() && tipHeld() <= 0 && !testing())} aria-pressed={tipOn()} title={tipTitle()} aria-label={`${t('tip')}: ${tipTitle()}`} onClick={tipTapped}>
              <Icon name="lightbulb" /><span class="lbl">{t('tip')}</span>
              <span class="tip-count" aria-hidden="true">{testing() ? '∞' : tipHeld()}</span>
            </button>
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
                <div class="stat stat-pair" classList={{ ok: w.seconds <= def.par }}><b>{clock(w.seconds)} / {clock(def.par)}</b><span>{t('timeTaken')} / {t('parTime')}</span></div>
              </div>
              <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
              <p>{w.swift ? t('win.textSwift') : w.flawless ? t('win.textFlawless', { t: clock(def.par) }) : w.stars < 3 ? t('win.textStars', { n: def.stars[1] }) : t('win.text3')}</p>
              <div class="row">
                <button type="button" class="win-back" aria-label={(props.back ?? LEVELS_BACK()).label} title={(props.back ?? LEVELS_BACK()).label} onClick={() => navigate((props.back ?? LEVELS_BACK()).href)}><Icon name="arrow-left" /> <span>{(props.back ?? LEVELS_BACK()).label}</span></button>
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
        {(h) => <HelpDialog basics={h.basics} feats={h.feats} examples={h.examples} taught={taught()} much={h.much} review={h.review} at={h.at} onClose={closeHelp} />}
      </Show>
    </>
  );
}
