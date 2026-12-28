// One level of Hive on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
// The level in play is kept on the device after every move (state/progress.ts) and comes back paused.
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { filterQuery } from '../../shared/LevelFilters';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { playLayout } from '../../shared/layout';
import { mine } from '../state/mine';
import { clicksSwapped, leftHanded, touchable, touchSwitch } from '../../shared/prefs';
import { wardrobe } from '../../crates/state/outfit';
import { testing } from '../../crates/state/testing';
import { signInEnabled } from '../../shared/account';
import { now as today } from '../../shared/holiday';
import { localToday } from '../../crates/state/daily';
import { OverLevel, type LevelPage } from '../../shared/play/OverLevel';
import { useOthers } from '../../shared/play/Others';
import { PlayFrame, Tool, Value } from '../../shared/play/PlayFrame';
import { useArmed } from '../../shared/play/PlayMenu';
import type { Room } from '../../shared/play/room';
import { ToolBubble } from '../../shared/play/ToolBubble';
import { WinDialog, type WinProps } from '../../shared/play/WinDialog';
import { forgetWon, noteWon } from '../../shared/play/won-level';
import { Button } from '../../shared/ui/Button';
import { Bubble } from '../../shared/ui/Bubble';
import { feedbackOpen } from '../../shared/feedback';
import { overlayOpen } from '../../shared/ui/overlay';
import { Badges, Stars } from '../../shared/ui/Signs';
import { cellOpened, levelWon } from '../achievements';
import { solve } from '../core/solver.js';
import { cappedLeft, guess, honeyLeft, isWon, newPlay, stepOf } from '../core/game.js';
import { parse } from '../core/rules.js';
import { chargeTips, explain, findTip, techniquesOf, TIP_MAX, tipMs, tipVariant, guideVariant } from '../core/tips.js';
import { t } from '../i18n';
import type { HiveLevel } from '../levels';
import { clock } from '../clock';
import { progress } from '../state/progress';
import { save } from '../state/save';
import { sync as progressSync } from '../state/sync';
import { type Arrow, capStep, firstCap } from './cap-step';
import { attachInput, gameKey, hintKeyOf } from './input';
import { drawHat } from './keeper.js';
import { createRenderer, reducedMotion } from './renderer.js';
import { featuresOn } from './features-on';
import { HelpDialog } from './HelpDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import { GUIDE_ALL, exampleKey, examplesFor, guideCard, taughtTechs } from './guide-scenes.js';
import { tipCluesText, wrongLine } from './tip-clues';
import { ModeTrack } from './ModeTrack';
import { Note } from './Note';
import { placeFound, type Place } from './note-place';
import { PLAY_SOUNDS } from './sounds';
import './play.css';

/** What is new in a level, counted in words: "2 kinds of clue and 1 solving technique". */
function muchWhat(clues: number, techs: number) {
  const n = (kind: 'clues' | 'techs', k: number) => (k ? t(`much.${kind}${k === 1 ? '1' : 'N'}`, { n: k }) : '');
  const a = n('clues', clues), b = n('techs', techs);
  return a && b ? t('much.and', { a, b }) : a || b;
}
/** Where the way back leads: the campaign's levels by default. */
export type Back = { href: string; label: string };
const LEVELS_BACK = (): Back => ({ href: `/hive${filterQuery()}`, label: t('tabLevels') });

/** A result in words: "1 mistake · 0:58". */
const made = (mistakes: number, seconds?: number) => [mistakes === 1 ? t('mistakes1') : t('mistakesN', { n: mistakes }), seconds == null ? '' : clock(seconds)].filter(Boolean).join(' · ');

/** Plays what sounds.ts lists for a play event (sounds.test.ts checks every event has its line). */
function heard(e: keyof typeof PLAY_SOUNDS) {
  const r = PLAY_SOUNDS[e];
  if ('sfx' in r) sfx(r.sfx, { rate: r.rate });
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

// (`cells`: a tip of several cells that only together lead on, each with its own clues; `cell` is the first of them)
type Tip = { cell: number; honey: boolean; from: string[]; total: boolean; tech: string; dead?: boolean; cells?: { cell: number; honey: boolean; from: string[]; tech: string }[] };
/** A mistake explained: the cell, what it holds, and the clues in view the move went against (none: `tech` null). */
type Wrong = { cell: number; honey: boolean; from: string[]; total: boolean; tech: string | null };

/**
 * kind and num: the level in the head ("Level" "3", "Daily" "23 Dec"); full: num in full; by: its author or its year.
 * onNext: what "Next level" does (none: no such button). nextHref: the address it leads to (none: the way back's). back: where the way back leads. builtBy: a level a player built
 * (the Workshop): it counts for no achievement (the Workshop's own count from its lists), and nobody's results are shown.
 * onDevice: a level made here (Endless): the server does not know it, so it has no results of others.
 * campaign: a level of the campaign, which teaches: it never asks whether the player would rather learn there first.
 */
export function Game(props: { def: HiveLevel; kind?: string; num: string; full?: string; by?: string; onNext?: () => void; nextHref?: () => string; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean; onDevice?: boolean }) {
  const def = props.def;
  const others = signInEnabled() && !props.builtBy && !props.onDevice
    ? useOthers(() => `/api/hive/levels/${encodeURIComponent(def.id)}/results`, { result: (r) => made(r.mistakes ?? 0, r.seconds), badges: [t('flawless'), t('swift')] }, progressSync) : undefined;
  const navigate = useNavigate();
  const board = parse(def);
  const kept = progress.load(def);
  let play = newPlay(board);
  if (kept && kept.open.length === board.n) { play.open = kept.open as typeof play.open; play.mistakes = kept.mistakes; }
  const [counts, setCounts] = createSignal({ mistakes: play.mistakes, caps: cappedLeft(board, play), honey: honeyLeft(board, play) });
  // the clock: ms counted while running; it starts with the first guess and stops while paused
  let ms = kept?.ms ?? 0, runningSince = -1;
  const [shownSec, setShownSec] = createSignal(Math.floor(ms / 1000));
  const [started, setStarted] = createSignal(!!kept), [finished, setFinished] = createSignal(false);
  // Two things pause a level under way: More being open, and on a desktop Pause (or the window left). A level resumed
  // opens paused: with the drawer for fingers, with Pause on a desktop
  const desktop = () => playLayout() === 'desktop', resumed = !!kept && !isWon(board, play);
  const [menu, setMenuSig] = createSignal(resumed && !desktop()), [held, setHeld] = createSignal(resumed && desktop());
  const [over, setOver] = createSignal<LevelPage | null>(null);
  const paused = () => started() && !finished() && (menu() || held() || !!over() || feedbackOpen());
  // All honey found and caps left: a card says that they are empty, until the next move, and the switch says empty by itself
  const allFound = () => counts().honey === 0 && counts().caps > 0;
  const [found, setFound] = createSignal(allFound());
  const [mode, setMode] = createSignal<'honey' | 'empty'>(allFound() ? 'empty' : 'honey');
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
  const [tipSaid, setTipSaid] = createSignal(false); // and whether its words do ("Understood" closes only them)
  const [tipWait, setTipWait] = createSignal(false); // none held, and the bubble says when the next one comes
  let tipButton: HTMLButtonElement | undefined;
  const [win, setWin] = createSignal<Pick<WinProps, 'title' | 'stars' | 'tip' | 'badges' | 'numbers' | 'best' | 'text'> | null>(null);
  // the honey total gets its card on the first level that needs it (never an Easy one: generator.js limitsFor)
  const feats = [...featuresOn(board, def), ...(solve(board, { useTotal: false }).solved ? [] : ['total'])];
  const fresh = feats.filter((f) => !save.seen(f));
  // and the solving techniques the level asks for, each with the variations that come up: their worked examples, as
  // far as the player has not been shown them, follow the new clues in the same dialog
  // (the very first level holds only the three cards to start with: how one clue works comes with the second)
  const starts = !save.seen('basic');
  const examples = examplesFor(techniquesOf(board), (key: string) => save.seen(key)).filter((e: { tech: string }) => !starts || e.tech !== 'single');
  const taught = () => (testing() ? [...GUIDE_ALL] : taughtTechs((key: string) => save.seen(key)));
  // outside the campaign, a level that brings three new things or more (kinds of clue, techniques) asks first whether
  // the player would rather learn them there (not a level of their own making)
  const newTechs = new Set(examples.map((e: { tech: string }) => e.tech).filter((tech: string) => !taught().includes(tech))).size;
  const much = !props.campaign && props.builtBy !== 'me' && fresh.length + newTechs >= MUCH
    ? { what: muchWhat(fresh.length, newTechs), leave: () => navigate(LEVELS_BACK().href) } : undefined;
  type Help = { basics: boolean; feats: string[]; examples?: { tech: string; id: string }[]; much?: Much; review?: boolean; at?: { tech: string; variant?: string | null } };
  const [help, setHelp] = createSignal<Help | null>(
    starts ? { basics: true, feats, examples, much } : fresh.length || examples.length ? { basics: false, feats: fresh, examples, much } : null,
  );
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, frame!: HTMLElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let tickTimer = 0, winTimer = 0;
  // the solver's step for each cell, for the reveal log (worked out once, after the board shows)
  let steps: { level: number; grade?: number; tech?: string; depth?: number; chain?: number; pairs?: boolean; sets?: boolean }[] | null = null, stepAt: Int16Array | null = null;
  let lastReveal = -1;

  const elapsed = () => ms + (runningSince >= 0 ? performance.now() - runningSince : 0);
  /** Charges the tips with the play time since the last call. */
  function accrue() {
    const e = elapsed(), r = chargeTips({ held: tipHeld(), charge: tipCharge }, e - tipAt, TIP_MS);
    tipAt = e; tipCharge = r.charge;
    if (r.held > tipHeld()) { setTipHeld(r.held); setTipWait(false); heard('tipReady'); }
    setTipFill(r.held >= TIP_MAX ? 1 : r.charge / TIP_MS);
  }
  // a mistake explained: the clues the move went against, rimmed in red, until the next move or its Hide button. It
  // shows in the tip's place (the board draws one of them), and the tip comes back after it
  const [wrong, setWrong] = createSignal<Wrong | null>(null);
  const showTip = (on: boolean) => { setTipOn(on); setTipSaid(on); if (!wrong()) renderer?.setTip(on ? tip() : null); };
  const showWrong = (w: Wrong | null) => {
    if (!w && !wrong()) return;
    setWrong(w);
    renderer?.setTip(w ? { ...w, wrong: true } : tipOn() ? tip() : null);
  };
  const noTip = () => !tip() && tipHeld() <= 0 && !testing();
  createEffect(() => { if (paused() || menu()) setTipWait(false); });
  function tipTapped() {
    if (done || win() || help() || overlayOpen()) return;
    if (paused() && noTip()) return;
    showWrong(null);
    if (tip()) { if (tipOn()) heard('tipHide'); else heard('tip'); showTip(!tipOn()); return; }
    if (noTip()) { heard(tipWait() ? 'tipHide' : 'tip'); setTipWait(!tipWait()); return; }
    let found: Tip | null = null;
    try { found = findTip(board, play.open, { top: def.tier }); } catch { /* no tip then */ }
    if (!found) return;
    setHeld(false);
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
      ? <><b>{t(`tech.${tp.tech}.name`)} · {t(`guide.${tp.tech}.${variant}`)}:</b> {t(`tech.${tp.tech}.tip.${variant}`)}</>
      : <><b>{t(`tech.${tp.tech}.name`)}:</b> {t(`tech.${tp.tech}.tip`)}</>;
  };
  /** How long until the next tip, and how often one comes, in words. */
  const tipIn = () => clock(Math.ceil((1 - tipFill()) * TIP_MS / 1000));
  const tipEvery = () => { const s = TIP_MS / 1000; return s === 60 ? t('tipEvery.1') : s % 60 ? t('tipEvery.s', { n: s }) : t('tipEvery.m', { n: s / 60 }); };
  const waiting = () => tipHeld() <= 0 && !testing();
  const tipTitle = () => testing() ? t('tipUnlimited') : tip() && tipOn() ? t('tipHide')
    : `${t('tipHeld', { n: tipHeld(), max: TIP_MAX })} · ${tipHeld() >= TIP_MAX ? t('tipFull') : t('tipNext', { t: tipIn() })}`;
  let done = false; // the level is won (the dialog comes a moment later)
  const blocked = () => done || !!win() || !!help() || paused() || overlayOpen();
  function run(on: boolean) {
    if (on && runningSince < 0) { runningSince = performance.now(); tickTimer = window.setInterval(() => { setShownSec(Math.floor(elapsed() / 1000)); accrue(); }, 250); }
    if (!on && runningSince >= 0) { accrue(); ms = elapsed(); runningSince = -1; clearInterval(tickTimer); setShownSec(Math.floor(ms / 1000)); }
  }
  /** Runs the clock when the level is under way and nothing stops it. */
  const sync = () => run(!done && started() && !paused() && !help() && document.visibilityState === 'visible');
  const pause = (on: boolean) => { if (!done && started()) setHeld(on); };
  const setMenu = (on: boolean) => { setMenuSig(on); if (on) setHeld(false); };
  /** Fingers have no Pause: the drawer is it. */
  const stop = () => { if (desktop()) pause(true); else if (started() && !done && !overlayOpen()) setMenu(true); };
  createEffect(on(paused, () => queueMicrotask(() => { // (after all that a tap in More changes: closing it and opening the settings)
    const p = paused();
    if (gone) return;
    renderer?.setHidden(p);
    if (p) unlight();
    sync();
    keep(); // the time so far, kept (a reload or a closed tab runs no cleanup)
  }), { defer: true }));
  let gone = false;
  onCleanup(() => { gone = true; });
  const keep = () => { if (started() && !done) progress.store(def, play, elapsed(), { held: tipHeld(), charge: tipCharge, used: tipUsed() }); };
  const refresh = () => setCounts({ mistakes: play.mistakes, caps: cappedLeft(board, play), honey: honeyLeft(board, play) });

  /** The clues lit by a tap: how many, for the button that turns them all off. */
  const [lit, setLit] = createSignal(0);
  const unlight = () => { renderer?.clearHints(); setLit(0); };
  /** A tip read and closed still dims the board: the same button ends that too. */
  const cleared = () => !lit() && !(tipOn() && !tipSaid());
  const hintsOff = () => { if (cleared()) return; heard('hintsOff'); unlight(); if (tipOn()) showTip(false); };

  const hintKey = (h: ReturnType<NonNullable<typeof renderer>['hitAt']>) => hintKeyOf(board, h);

  function act(c: number, honey: boolean) {
    if (blocked()) return;
    if (!started()) { setStarted(true); lastReveal = performance.now(); }
    sync();
    const r = guess(board, play, c, honey);
    if (r === 'none') return;
    showWrong(null);
    setTipWait(false); setFound(false);
    if (r === 'mistake') {
      heard('mistake'); renderer?.miss(c);
      try { showWrong(explain(board, play.open, c)); } catch { /* the shake alone then */ }
    } else {
      const last = honey && honeyLeft(board, play) === 0 && !isWon(board, play);
      if (last) { heard('allHoney'); setFound(true); setMode('empty'); } else if (honey) heard('honey'); else heard('empty');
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

  /** The cap chosen with the arrow keys (none until the first one, and none any more once the mouse moves). */
  let ring: number | null = null;
  const setRing = (c: number | null) => { if (c === ring) return; ring = c; renderer?.setRing(c); };
  function step(arrow: Arrow) {
    if (blocked()) return;
    const to = ring === null ? firstCap(board, play.open) : capStep(board, play.open, ring, arrow);
    if (to === null) return;
    renderer?.setPointer(null, null);
    setRing(to);
    moved(); // (a zoomed comb follows the ring)
  }

  /** Whether a clue's cells were lit this attempt (the In Your Head achievement). */
  let peeked = false;

  function won() {
    done = true;
    setRing(null);
    setFinished(true);
    run(false);
    progress.clear(def.id);
    unlight();
    const seconds = Math.floor(ms / 1000); // as the clock shows it
    showWrong(null); setTip(null); showTip(false);
    if (!props.builtBy) levelWon(play.mistakes, peeked);
    const r = save.recordWin(def, play.mistakes, seconds, !!props.daily && props.daily === localToday(today()), tipUsed());
    noteWon(props.nextHref?.() ?? way.href);
    renderer?.celebrate();
    jingle('win', 0.1);
    const text = tipUsed() ? t('win.textTip') : r.swift ? t('win.textSwift') : r.flawless ? t('win.textFlawless', { t: clock(def.par) }) : r.stars < 3 ? t('win.textStars', { n: def.stars[1] }) : t('win.text3');
    const w = {
      title: t(r.swift ? 'win.swift' : r.flawless ? 'win.flawless' : 'win.' + r.stars), stars: r.stars, tip: tipUsed(), best: r.isBest && r.hadBest, text,
      badges: { first: r.flawless ? t('flawless') : undefined, second: r.swift ? t('swift') : undefined },
      badgeRules: [{ name: t('flawless'), text: t('flawlessRule') }, { name: t('swift'), text: t('swiftRule') }],
      numbers: [
        { value: String(play.mistakes), name: t(play.mistakes === 1 ? 'winMistakes1' : 'winMistakes'), good: play.mistakes === 0 },
        { value: def.stars[1] ? `≤ ${def.stars[1]}` : '0', name: t('for3'), good: r.stars === 3 },
        { value: `${clock(seconds)} / ${clock(def.par)}`, name: t('winTime'), good: seconds <= def.par },
      ],
    };
    winTimer = window.setTimeout(() => setWin(w), reducedMotion ? 0 : 1100);
  }

  function restart() {
    stopJingle();
    forgetWon();
    heard('restart');
    clearTimeout(winTimer);
    run(false);
    play = newPlay(board);
    done = false;
    setFinished(false);
    ms = 0; setShownSec(0); peeked = false;
    tipAt = 0; tipCharge = 0; setTipFill(0); setTipHeld(0); setTipUsed(false); setTipWait(false); showWrong(null); setTip(null); showTip(false);
    setFound(false); if (counts().honey === 0) setMode('honey'); // (it went to empty by itself)
    setStarted(false); setHeld(false); setWin(null); setRing(null);
    progress.clear(def.id);
    unlight();
    renderer?.calm();
    renderer?.load(play);
    refresh();
  }
  const sure = () => started() && !done, armed = useArmed(restart, sure); // its clock starts over: it asks, on a desktop too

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
    setMusic('hive');
    renderer = createRenderer(canvas, stage, board);
    renderer.load(play);
    if (paused()) renderer.setHidden(true, true); // a level resumed from its save opens with the curtain down
    setTimeout(() => { try { const s = solve(board); steps = s.steps; stepAt = stepOf(board, s); } catch { /* the log goes without steps */ } }, 300);
    const detach = attachInput(canvas, {
      tap: (x, y, button, type) => {
        if (blocked()) return;
        const h = renderer!.hitAt(x, y);
        if (h?.kind === 'tipArrow') { renderer!.focusTip(); moved(); return; }
        const key = hintKey(h);
        if (key) { const shown = renderer!.toggleHint(key); setLit(lit() + (shown ? 1 : -1)); if (shown) heard('hint'); else heard('hintOff'); peeked = true; return; }
        if (h?.kind !== 'cell') return;
        act(h.c, type === 'mouse' ? (button === 0) !== clicksSwapped() : mode() === 'honey');
      },
      pan: (dx, dy) => { if (!paused()) { renderer!.pan(dx, dy); moved(); } },
      pinch: (x, y, f) => { if (!paused()) { renderer!.zoomAt(x, y, f); moved(); } },
      wheel: (x, y, f) => { if (!paused()) { renderer!.zoomAt(x, y, f); moved(); } },
      holdStart: (x, y) => { if (blocked()) return; const k = hintKey(renderer!.hitAt(x, y)); if (k) peeked = true; renderer!.setHeld(k); },
      holdEnd: () => renderer!.setHeld(null),
      key: (e) => {
        if (help() || win() || done || !gameKey(e, overlayOpen)) return;
        e.preventDefault();
        if (e.key.startsWith('Arrow')) { step(e.key as Arrow); return; } // (held down it goes on)
        if (e.repeat) return; // held down: Escape from closing what lay over the board, or R, which would answer its own question
        switch (e.key) {
          case ' ': flip(); break;
          case 'p': case 'P': case 'Escape': if (held()) { pause(false); sfx('on'); } else if (started()) { stop(); sfx('off'); } break;
          case 'r': case 'R': armed.press(); break;
          case 'h': case 'H': if (ring !== null) act(ring, true); break;
          case 'e': case 'E': if (ring !== null) act(ring, false); break;
          case 't': case 'T': tipTapped(); break;
          case 'c': case 'C': hintsOff(); break;
        }
      },
    });
    const onMouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') { setRing(null); const r = canvas.getBoundingClientRect(); renderer?.setPointer(e.clientX - r.left, e.clientY - r.top); } };
    const onLeave = () => renderer?.setPointer(null, null);
    canvas.addEventListener('pointermove', onMouse);
    canvas.addEventListener('pointerleave', onLeave);
    // the page hidden or the window left: the level pauses itself (the board hidden too, so no free thinking time)
    const away = () => { if (document.visibilityState !== 'visible' || !document.hasFocus()) stop(); else sync(); };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', away);
    window.addEventListener('pagehide', keep);
    // left-handed: Pim and his ledge in the lower right corner, out of the way of the hand
    createEffect(on(leftHanded, (l) => renderer?.setMirror(l)));
    sync();
    onCleanup(() => {
      keep();
      run(false);
      stopJingle();
      detach();
      canvas.removeEventListener('pointermove', onMouse);
      canvas.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('blur', away);
      window.removeEventListener('pagehide', keep);
      clearTimeout(winTimer);
      renderer!.destroy();
    });
  });

  // where everything is: the room between the tools, the sign on a phone, and whether the comb lies behind the level
  const [room, setRoom] = createSignal<Room>({ top: 0, right: 0, bottom: 0, left: 0 }), [plate, setPlate] = createSignal(false);
  const [place, setPlace] = createSignal<Place>({ layout: playLayout(), win: { width: innerWidth, height: innerHeight }, room: room(), sign: { top: 0, right: 0, bottom: 0, left: 0 } });
  const moved = () => { const at = frame.querySelector('.ui-play-level')?.getBoundingClientRect(); setPlate(!!at && !!renderer?.behind(at)); };
  function laidOut(r: Room) {
    if (!renderer) return;
    const l = playLayout(), x = frame.querySelector('.ui-play-back')?.getBoundingClientRect().left ?? 12;
    setRoom(r);
    renderer.setInsets(r);
    renderer.setSign(l === 'phone' ? { x, bottom: r.bottom + 18, height: 48 } : l === 'phone-side' ? { x, bottom: 22, height: 50 } : null);
    setPlace({ layout: l, win: { width: innerWidth, height: innerHeight }, room: r, sign: renderer.signBox() });
    moved();
  }
  createEffect(on(leftHanded, () => { if (renderer) laidOut(room()); }, { defer: true }));

  const openHelp = () => { setHelp({ basics: true, feats, review: true }); sync(); };
  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  const named = (num = props.num) => [props.kind, num].filter(Boolean).join(' ');
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: named() }), def, undefined, true);
    navigate(`/hive/editor/${copy.id}`);
  }
  const way = props.back ?? LEVELS_BACK();
  const Clock = () => <i class="hive-clock" classList={{ over: shownSec() > def.par }} style={{ '--p': Math.min(1, shownSec() / def.par) }} />;
  const how = (of: Tip | Wrong) => (of.tech && guideCard(of.tech) ? [{ name: t('guide.how'), sfx: 'open', onClick: () => openGuide(of.tech!, of) }] : []);
  // Clear comes and goes, and nothing else may move for it: first among the tools (a tablet on its side: over them, play.css); on a phone, whose
  // tools have no room, in the sign's row at the other end, on its side over the sign
  const phone = () => playLayout() === 'phone' || playLayout() === 'phone-side';
  const Unlight = () => <Tool icon="eraser" name={t('hintsOff')} label={t('hintsOffAll')} keys="C" sfx="none" onClick={hintsOff} />;
  const CLEAR = { width: 118, height: 48 };
  const clearBox = (): Room => {
    const { layout: l, sign: s, win: w } = place(), left = s.left + s.right < w.width ? (l === 'phone' ? w.width - s.left - CLEAR.width : s.left) : l === 'phone' ? w.width - s.right : s.right - CLEAR.width;
    const top = l === 'phone' ? s.top : s.top - 14 - CLEAR.height;
    return { left, top, right: left + CLEAR.width, bottom: top + CLEAR.height };
  };
  const notUnder = () => [...(renderer?.tipBoxes() ?? []), ...(!cleared() && phone() ? [clearBox()] : [])];
  // All honey found, it stays at empty: a finger already on its way to switch would only put it back to honey
  const flip = () => { if (allFound()) return; setMode(mode() === 'honey' ? 'empty' : 'honey'); heard('mode'); };
  // The switch goes over as the finger comes down: iOS leaves out clicks when taps follow each other fast. Within DEAD ms it is the same tap.
  const DEAD = 80;
  let flipped = -DEAD;
  const press = (e: PointerEvent) => { const now = performance.now(); if (e.button !== 0 || now - flipped < DEAD) return; flipped = now; flip(); };
  // a mouse has two buttons for it; a finger on the same screen has none
  const noSwitch = () => desktop() && !(touchSwitch() && touchable());
  const saying = () => t(mode() === 'honey' ? 'modeHoney' : 'modeEmpty');

  return (
    <PlayFrame under ref={(el) => { frame = el; }} onRoom={laidOut} plate={plate()} paused={paused()} back={way}
      level={{ kind: props.kind, name: props.num, full: props.full, by: props.by, tier: def.tier, tierName: t('label.' + def.label) }}
      values={<>
        <Value icon={<Icon name="x" class="ui-i hive-x" />} label={`${t('mistakes')}: ${counts().mistakes}`} value={String(counts().mistakes)} usual="19" alert={counts().mistakes > def.stars[1]} />
        <Value icon={<Show when={paused()} fallback={<Clock />}><Icon name="pause" class="ui-i" /></Show>} label={t('timeOf', { t: clock(shownSec()), p: clock(def.par) })}
          value={clock(shownSec())} usual="59:59" sub={`/ ${clock(def.par)}`} onClick={desktop() || !started() || finished() ? undefined : () => setMenu(true)} />
      </>}
      bar={<><Show when={!cleared()}><Unlight /></Show><Tool icon="rotate-ccw" name={armed.armed() ? armed.word() : t('restart')} other={t('restart')} kind={armed.armed() ? 'red' : undefined} keys="R" sfx="none" onClick={armed.press} /></>}
      center={<button type="button" role="switch" class="hive-say" hidden={noSwitch()} data-sfx="none" aria-checked={mode() === 'empty'} aria-disabled={allFound() ? 'true' : undefined} aria-label={`${t('modeTitle')}: ${saying()}`} title={`${t('modeTitle')}: ${saying()}`}
        classList={{ empty: mode() === 'empty' }} onPointerDown={press} onClick={(e) => { if (e.detail === 0) flip(); }}><ModeTrack /></button>}
      tools={<>
        <Show when={!cleared() && !desktop() && !phone()}><span class="hive-unlight"><Unlight /></span></Show>
        <Tool icon="lightbulb" name={t('tip')} label={`${t('tip')}: ${tipTitle()}`} keys="T" ref={(el) => { tipButton = el; }} count={testing() ? '∞' : waiting() ? tipIn() : tipHeld()} waits={waiting()} fill={tipHeld() >= TIP_MAX || testing() ? undefined : tipFill()} pressed={tipOn()} ring={tipOn() ? 'violet' : undefined} sfx="none"
          disabled={!!win() || finished() || (paused() && noTip())} onClick={tipTapped} />
        <Show when={desktop()}>
          <Tool icon={held() ? 'play' : 'pause'} name={held() ? t('resumeGame') : t('pause')} other={held() ? t('pause') : t('resumeGame')} keys="P" sfx={held() ? 'on' : 'off'} pressed={held()} disabled={!started() || finished()} onClick={() => pause(!held())} />
        </Show>
      </>}
      menuOpen={menu()} onMenu={setMenu}
      menu={{
        goals: [
          { icon: <Stars n={3} size={18} />, text: def.stars[1] === 0 ? t('noMistake') : def.stars[1] === 1 ? t('atMost1') : t('atMost', { n: def.stars[1] }) },
          { icon: <Clock />, text: t('swift'), value: t('swiftGoal', { t: clock(def.par) }) },
          { icon: <i class="hive-cap" />, text: t('capsLeft'), value: String(counts().caps) },
        ],
        best: save.best(def.id) == null ? null : {
          stars: <><Stars n={save.starsOf(def)} tip={save.assisted(def.id)} size={15} /><Badges size={18} first={save.flawless(def.id) ? t('flawless') : undefined} second={save.swift(def.id) ? t('swift') : undefined} /></>,
          text: made(save.best(def.id)!, save.bestTime(def.id) ?? undefined),
        },
        others, restart: { onRestart: restart, sure }, help: openHelp, edit: canEdit() ? openInEditor : undefined, resume: t('resumeGame'), onApp: setOver,
        state: () => ({ level: def, open: Array.from(play.open).join(''), mistakes: play.mistakes, ms: Math.round(elapsed()), tips: { held: tipHeld(), used: tipUsed() }, won: done }),
      }}>
      <div class="hive-comb" ref={stage}><canvas ref={canvas} /></div>
      <Show when={!cleared() && phone() && !paused()}>
        <div class="hive-clear" style={{ left: `${clearBox().left}px`, top: `${clearBox().top}px`, width: `${CLEAR.width}px` }}><Button icon="eraser" label={t('hintsOffAll')} sfx="none" onClick={hintsOff}>{t('hintsOff')}</Button></div>
      </Show>
      {/* the honey left is on the board, on Pim's sign (renderer.js); read out here */}
      <span class="ui-unseen" aria-live="polite">{t('honeyLeft')} {counts().honey}</span>
      {/* (in every layout: a desktop's window may get narrower while it is paused, and then there is no Pause among the tools) */}
      <Show when={held() && paused()}><div class="hive-paused-go"><Button kind="gold" icon="play" sfx="on" onClick={() => pause(false)}>{t('resumeGame')}</Button></div></Show>
      {/* a mistake in words: what the cap holds and why, with the clues it went against counted by kind */}
      <Show when={!paused() ? wrong() : null} keyed>
        {(w) => (
          <Note place={place} cells={notUnder} kind="bad" icon="x" actions={[...how(w), { name: t('wrong.hide'), sfx: 'close', onClick: () => showWrong(null) }]}>
            <b>{t(w.honey ? 'wrong.honey' : 'wrong.empty')}</b> {t(wrongLine(w))}
            <Show when={tipCluesText(board, w)}>{(list) => <>{' '}<small>{t('wrong.from', { list: list() })}</small></>}</Show>
          </Note>
        )}
      </Show>
      {/* the tip in words: its technique and how to think, with the way to its card in the strategy guide */}
      <Show when={!wrong() && tipSaid() && !paused() ? tip() : null} keyed>
        {(tp) => (
          <Note place={place} cells={notUnder} kind="tip" icon="lightbulb" actions={[...how(tp), { name: t('understood'), kind: 'gold', sfx: 'close', onClick: () => setTipSaid(false) }]}>
            <Show when={tp.cells} fallback={tipLine(tp)}><b>{t('tip.several.name')}:</b> {t('tip.several.tip')}</Show>
            <Show when={tp.dead}>{' '}<em>{t(testing() ? 'tip.dead.testing' : 'tip.dead')}</em></Show>
            {/* which clues those are: a clue's own cells light up with it, so the note counts them by kind */}
            <Show when={tipCluesText(board, tp)}>{(list) => <>{' '}<small>{t('tip.from', { list: list() })}</small></>}</Show>
          </Note>
        )}
      </Show>

      {/* the last honey found: what is left is empty. Out of the way of a mistake or a tip in words */}
      <Show when={found() && !finished() && !paused() && !help() && !wrong() && !(tip() && tipSaid())}>
        <div class="hive-found" ref={(el) => {
          // where it covers fewer of the caps it speaks of
          createEffect(() => { const p = place(); queueMicrotask(() => { const box = el.firstElementChild as HTMLElement | null; if (box) el.style.top = `${placeFound(p, box.offsetHeight, box.offsetWidth, renderer?.capBoxes() ?? [])}px`; }); });
        }} style={{ top: `${room().top + 8}px`, left: `${room().left + 12}px`, right: `${room().right + 12}px` }}>
          <Bubble onClose={() => setFound(false)}><i class="hive-found-ok"><Icon name="check" class="ui-i" /></i><span><strong>{t('allHoney')}</strong> {t('allHoneyText')}</span></Bubble>
        </div>
      </Show>
      <Show when={tipWait() && !finished() && !paused() && !help()}>
        <ToolBubble anchor={tipButton} kind="tip" icon="lightbulb" onClose={() => setTipWait(false)}>
          <strong class="hive-next-tip">{t('tipNextIn')} <span aria-live="off">{tipIn()}</span></strong> {t('tipHow', { every: tipEvery(), max: TIP_MAX })}
        </ToolBubble>
      </Show>

      <Show when={win()} keyed>{(w) => (
        <WinDialog {...w} confetti="honey" pim={wardrobe.worn() ? undefined : { hat: drawHat }} others={others} level={named(props.full)} back={way} again={restart}
          next={props.onNext ? { name: props.nextLabel ?? t('nextLevel'), onNext: props.onNext } : undefined} />
      )}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="hive" onClose={() => { setOver(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>
        {(h) => <HelpDialog basics={h.basics} feats={h.feats} examples={h.examples} taught={taught()} much={h.much} review={h.review} at={h.at} onClose={closeHelp} />}
      </Show>
    </PlayFrame>
  );
}
