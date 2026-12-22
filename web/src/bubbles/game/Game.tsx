// One level of Bubbles on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { closesHelp } from '../../shared/dialog-keys';
import { useNavigate } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { jingle, setMusic, sfx, stopJingle, winScreenSounds } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { HeadActions, type HeadAction } from '../../shared/HeadActions';
import { mine } from '../state/mine';
import { filterQuery } from '../../shared/LevelFilters';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { canPower, colorOf, featuresOf, finalScore, initialState, isWon, loadLevel, MAX_CHARGES, METER, POWERS, shoot, SHOT_BONUS, shotsLeft, starLimits, starsFor, swapped } from '../core/engine.js';
import { t, tr } from '../i18n';
import type { BubbleLevel } from '../levels';
import { Badges, Pips, Stars } from '../Stars';
import { achievements } from '../../achievements/store';
import { holiday, now } from '../../shared/holiday';
import { signInEnabled } from '../../shared/account';
import { formatDate } from '../../crates/dates';
import { localToday } from '../../crates/state/daily';
import { ResultsDialog } from './ResultsDialog';
import { t as cratesT } from '../../crates/i18n';
import { wardrobe } from '../../crates/state/outfit';
import { levelWon, shotDone, undone } from '../achievements';
import { save } from '../state/save';
import { attachInput } from './input';
import { createRenderer, reducedMotion, rowsAbove } from './renderer.js';
import { onBoardFrame } from '../../shared/frames';
import { HelpDialog } from './HelpDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import { StarMeter } from './StarMeter';

type State = ReturnType<typeof initialState>;
type Win = { score: number; bonus: number; shots: number; stars: number; flawless: boolean; hadFlawless: boolean; optimal: boolean; hadOptimal: boolean; beyond: boolean; newBest: boolean };

/** Where the way back leads: the campaign's levels by default. */
export type Back = { href: string; label: string };
const LEVELS_BACK = (): Back => ({ href: `/bubbles${filterQuery()}`, label: t('tabLevels') }); // the filter it was opened with

/** title: what stands between the way back and the action (the level, while playing); "Bubbles" without one. */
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

/** The win screen's stars and badges heard as they come in (the Optimal badge always sits stacked here). */
function WinSounds(props: { stars: number; flawless: boolean; optimal: boolean }) {
  onCleanup(winScreenSounds(props.stars, [...(props.flawless ? [{ optimal: false, stacked: false }] : []), ...(props.optimal ? [{ optimal: true, stacked: true }] : [])], reducedMotion));
  return null;
}

/** A score with thousands separators, in the page's language. */
const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * kind and num: what the header calls the level ("Level", "3 / 25"). onNext: what "Next level" does (none: no such
 * button). back: where the way back leads (the campaign's levels by default). daily: the date of a daily challenge (a
 * win on that day on this device is on time; the players' results can be opened).
 */
/** builtBy: a level a player built (the Workshop): it counts for no achievement. */
export function Game(props: { def: BubbleLevel; kind: string; num: string; onNext?: () => void; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean }) {
  const def = props.def;
  const navigate = useNavigate();
  const L = loadLevel(def);
  const [state, setState] = createSignal<State>(initialState(L));
  const [history, setHistory] = createSignal<State[]>([]);
  const [usedUndo, setUsedUndo] = createSignal(false);
  const [usedSwap, setUsedSwap] = createSignal(false); // for the achievement of a win without a swap
  const [win, setWin] = createSignal<Win | null>(null);
  // a daily challenge: the players' results, when sign-in is set up
  const [results, setResults] = createSignal(false);
  const showResults = props.daily && signInEnabled() ? () => setResults(true) : undefined;
  const [lost, setLost] = createSignal(false);
  // proved that the shots left cannot win any more (core/stuck.js, in a worker, at any number of shots left): a note
  // says so with Undo and Restart at hand, and the stuck sound plays once as it turns up
  const [doomed, setDoomed] = createSignal(false);
  let stuckWorker: Worker | null = null, stuckId = 0;
  function checkStuck(st: ReturnType<typeof state>) {
    setDoomed(false);
    const id = ++stuckId;
    const n = shotsLeft(L, st);
    if (typeof Worker === 'undefined' || st.left === 0 || n <= 0 || !Number.isFinite(n)) return;
    if (!stuckWorker) {
      stuckWorker = new Worker(new URL('../workers/stuck-worker.js', import.meta.url), { type: 'module' });
      stuckWorker.onmessage = (e) => {
        if (e.data.id !== stuckId || e.data.result !== 'lost' || doomed() || lost() || win()) return;
        setDoomed(true); sfx('stuck');
      };
    }
    stuckWorker.postMessage({ id, def: L.def, state: { ...st, cells: Array.from(st.cells as Uint8Array) } });
  }
  onCleanup(() => stuckWorker?.terminate());
  /** The final score of a board cleared below the one-star line (the level is lost all the same), else null. */
  const [short, setShort] = createSignal<number | null>(null);
  let shortTimer = 0, winTimer = 0;
  // the help: the basics on the first level, a card for each special feature the first time a level has it (as in
  // Crates); the Help button shows both
  const feats = featuresOf(def);
  const fresh = feats.filter((f) => !save.seen(f));
  // outside the campaign, a level with much the player has not met asks first whether to learn it there (not a level
  // of their own making)
  const much = !props.campaign && props.builtBy !== 'me' && fresh.length >= MUCH
    ? { what: t('much.what', { n: fresh.length }), leave: () => navigate('/bubbles') } : undefined;
  const [help, setHelp] = createSignal<{ basics: boolean; feats: string[]; fresh?: boolean; review?: boolean; much?: Much } | null>(
    !save.seen('basic') ? { basics: true, feats, much } : fresh.length ? { basics: false, feats: fresh, fresh: true, much } : null,
  );
  const [restartArmed, setRestartArmed] = createSignal(false);
  // power-ups (levels with the power meter): the one loaded in the cannon, and whether the picker is open
  const [armed, setArmedSig] = createSignal<string | null>(null);
  const [picking, setPicking] = createSignal(false);
  function arm(kind: string | null) {
    if (kind && !canPower(L, state())) return;
    setArmedSig(kind);
    setPicking(false);
    renderer?.setPower(kind);
    if (kind) sfx('click');
  }
  let playbar!: HTMLDivElement, powerBtn: HTMLButtonElement | undefined, pickEl: HTMLDivElement | undefined;
  /** Where the power-up popover's middle goes: over the Power button, kept inside the play bar. */
  const [pickAt, setPickAt] = createSignal(0);
  function powerTapped() {
    if (armed()) { arm(null); return; }
    if (!canPower(L, state())) return;
    if (!picking() && powerBtn) {
      const bar = playbar.getBoundingClientRect(), b = powerBtn.getBoundingClientRect(), half = 95;
      setPickAt(Math.min(bar.width - half, Math.max(half, b.left + b.width / 2 - bar.left)));
    }
    setPicking(!picking());
  }
  // a tap anywhere else closes the popover (on the board it does not shoot as well)
  let dismissed = false;
  const closePick = (e: PointerEvent) => {
    dismissed = false;
    if (!picking() || pickEl?.contains(e.target as Node) || powerBtn?.contains(e.target as Node)) return;
    setPicking(false);
    dismissed = !!stage?.contains(e.target as Node);
  };
  document.addEventListener('pointerdown', closePick);
  // a turned phone or a resized window: the popover was placed for the bar as it was; closed, it opens in its place again
  const closeOnResize = () => setPicking(false);
  addEventListener('resize', closeOnResize);
  onCleanup(() => { document.removeEventListener('pointerdown', closePick); removeEventListener('resize', closeOnResize); });
  // A power-up to use: the button's ring glows (--power, 0-1) and the wand swings now and then (--wiggle, degrees),
  // timed by the board's frames: a CSS animation would update the screen at its full rate (up to 120 times a second)
  // while the board idles at 24.
  let powerShown = '';
  const smooth = (q: number) => q * q * (3 - 2 * q);
  const WIGGLE: [number, number][] = [[0, 0], [0.7, 0], [0.76, -16], [0.84, 14], [0.92, -8], [1, 0]]; // [part of 2.6 s, deg]
  const wiggleAt = (q: number) => {
    let i = 1;
    while (q > WIGGLE[i][0]) i++;
    const [q0, a0] = WIGGLE[i - 1], [q1, a1] = WIGGLE[i];
    return a0 + (a1 - a0) * smooth((q - q0) / (q1 - q0));
  };
  onCleanup(onBoardFrame((ms) => {
    if (reducedMotion || !powerBtn) return;
    const power = (0.5 - 0.5 * Math.cos((ms / 1300) * 2 * Math.PI)).toFixed(2), wiggle = wiggleAt((ms % 2600) / 2600).toFixed(1);
    if (power + wiggle === powerShown) return;
    powerShown = power + wiggle;
    powerBtn.style.setProperty('--power', power);
    powerBtn.style.setProperty('--wiggle', wiggle);
  }));
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, leftEl!: HTMLElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let aim = 90;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;

  const left = () => shotsLeft(L, state());
  const limits = starLimits(def);
  const blocked = () => !!win() || lost() || !!help();
  /** Nothing more to shoot: the board is clear or the shots are used up (the last shot may still be on its way). */
  const over = () => state().left === 0 || shotsLeft(L, state()) <= 0;
  // The shots made, counted: a shot's animation may be cut short by the next shot, an undo or a restart, and then what
  // comes after it (the notes, the win or the loss) is for the newer one to show.
  let shotNo = 0;

  /** Rows above the screen that still hold bubbles, as the board shows them (after a shot has landed). */
  const [above, setAbove] = createSignal(0);
  function showState(s: State, animate = false) {
    setState(s);
    if (!animate) renderer?.load(s);
    setAbove(rowsAbove(L, s));
  }
  /** Room the bubbles count keeps, so it does not change width with each shot. */
  const leftDigits = String(def.shots).length;
  // The points on the meter: the board's points while playing; at a win the bonus for the shots left counts up on top.
  const [shown, setShown] = createSignal(0);
  const meterMax = Math.max(limits.three * 1.12, 1);
  let countUp = 0;
  function showScore(to: number, slow = false) {
    cancelAnimationFrame(countUp);
    const from = shown(), t0 = performance.now(), dur = slow && !reducedMotion ? 1200 : 0;
    const step = (now: number) => {
      const f = dur ? Math.min(1, (now - t0) / dur) : 1;
      setShown(Math.round(from + (to - from) * (1 - (1 - f) ** 3)));
      if (f < 1) countUp = requestAnimationFrame(step);
    };
    step(t0);
  }

  function setAim(deg: number) {
    aim = Math.min(171, Math.max(9, deg));
    renderer?.setAim(aim);
  }

  /** Fires at once, also while the last shot is still on screen: that one jumps to its end. */
  async function fire() {
    if (dismissed) { dismissed = false; return; } // the tap that closed the power-up popover shoots nothing
    if (blocked() || over()) return;
    const before = state();
    const power = armed() && canPower(L, before) ? armed() : null;
    const shot = shoot(L, before, aim, power);
    if (!shot) return;
    if (power) { setArmedSig(null); setPicking(false); } // the renderer takes it out of the cannon as it fires
    const no = ++shotNo;
    setHistory([...history(), before]);
    setState(shot.state); // the counters move at once
    bump();
    checkStuck(shot.state);
    if (!props.builtBy) shotDone(shot);
    await renderer!.play(shot, shot.state);
    if (no !== shotNo) return; // a newer shot, an undo or a restart came first
    showState(shot.state, true);
    showScore(shot.state.score);
    if (isWon(shot.state)) {
      const score = finalScore(L, shot.state);
      if (starsFor(def, score) >= 1) won();
      else { // cleared, but under one star: the shots left count up on the meter, then the level is lost
        setShort(score);
        showScore(score, true);
        renderer?.setMood('shock');
        jingle('lose', reducedMotion ? 0 : 0.4);
        shortTimer = window.setTimeout(() => setLost(true), reducedMotion ? 0 : 1500);
      }
    }
    else if (shotsLeft(L, shot.state) <= 0) { setLost(true); renderer?.setMood('shock'); jingle('lose'); }
  }

  function swap() {
    if (blocked() || over() || state().cur === state().next) return;
    const s = swapped(state());
    setUsedSwap(true);
    setState(s);
    renderer?.swap(s);
  }

  function clearShort() { clearTimeout(shortTimer); setShort(null); }

  function undo() {
    const h = history();
    if (!h.length || win()) return;
    shotNo++;
    clearShort();
    setHistory(h.slice(0, -1));
    setUsedUndo(true);
    arm(null);
    checkStuck(h[h.length - 1]);
    if (!props.builtBy) undone();
    setLost(false);
    showState(h[h.length - 1], true);
    showScore(h[h.length - 1].score);
    renderer?.rewind(h[h.length - 1]); // like rewinding a tape, as in Crates
  }

  function restart() {
    stopJingle();
    if (history().length) sfx('restart');
    clearTimeout(restartTimer);
    setRestartArmed(false);
    shotNo++;
    setHistory([]);
    setUsedUndo(false);
    arm(null);
    checkStuck(initialState(L));
    setUsedSwap(false);
    setWin(null);
    clearTimeout(winTimer);
    clearShort();
    setLost(false);
    showState(initialState(L));
    showScore(0);
  }
  function restartTapped() {
    if (!touchScreen() || !history().length || restartArmed()) { restart(); return; }
    setRestartArmed(true);
    restartTimer = setTimeout(() => setRestartArmed(false), 3000);
  }

  /** The colours the level started with: the bubbles left fly out in them at a win (the queue has none left to show). */
  const levelColors = [...new Set(Array.from(initialState(L).cells as Uint8Array, (c) => colorOf(c)).filter((c) => c > 0))];

  function won() {
    const s = state(), score = finalScore(L, s), left = shotsLeft(L, s);
    const r = save.recordWin(def, score, s.shots, usedUndo(), !!props.daily && props.daily === localToday(now()));
    if (r.stars >= 1) {
      if (!props.builtBy) levelWon(left, usedSwap());
      // Pim's wardrobe is shared by the games: a win on a holiday puts its outfit there, told like an achievement
      const outfit = wardrobe.earn(holiday());
      if (outfit) achievements.push({ notice: { icon: 'shirt', kicker: cratesT('outfitNew'), title: cratesT('outfit.' + outfit), text: cratesT('outfitText'), href: '/settings' } });
    }
    const w = { score, bonus: score - s.score, shots: s.shots, stars: r.stars, flawless: r.flawless, hadFlawless: r.hadFlawless, optimal: r.optimal, hadOptimal: r.hadOptimal, beyond: r.beyond, newBest: r.isBest && r.hadBest };
    // the bubbles left fly up out of the cannon, each adding its points on the meter; the win shows once they are through
    const no = shotNo;
    jingle('win', 0.1);
    const ms = renderer?.celebrate(left, levelColors, SHOT_BONUS, (k: number) => { if (no === shotNo) showScore(s.score + (k + 1) * SHOT_BONUS); }) ?? 0;
    if (!ms) showScore(score, true);
    winTimer = window.setTimeout(() => setWin(w), reducedMotion ? 0 : ms ? ms + 500 : 1500);
  }

  const closeHelp = () => { save.markSeen('basic'); for (const f of feats) save.markSeen(f); setHelp(null); };

  function bump() {
    leftEl.classList.remove('bump');
    void leftEl.offsetWidth; // restart the CSS animation
    leftEl.classList.add('bump');
  }

  onMount(() => {
    setMusic('bubbles');
    renderer = createRenderer(canvas, stage, L);
    showState(state());
    setAim(90);
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, aim: () => aim, setAim, fire: () => void fire(), swap,
      key: (e) => {
        if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return true; }
        if (help()) { if (closesHelp(e)) { e.preventDefault(); closeHelp(); } return true; } // Enter: the focused button
        if (e.altKey || win() || lost()) return true;
        if (L.powers && /^[1-3]$/.test(e.key)) { e.preventDefault(); const k = POWERS[Number(e.key) - 1]; arm(armed() === k ? null : k); return true; }
        if (e.key === 'Escape' && (armed() || picking())) { e.preventDefault(); arm(null); return true; }
        switch (e.key) {
          case 'z': case 'Z': case 'Backspace': e.preventDefault(); undo(); return true;
          case 'r': case 'R': e.preventDefault(); restart(); return true;
        }
        return false;
      },
    });
    onCleanup(() => {
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      detach();
      clearTimeout(restartTimer);
      cancelAnimationFrame(countUp);
      renderer!.destroy();
    });
  });

  const stars = () => save.starsOf(def);

  const openHelp = () => setHelp({ basics: true, feats, review: true });
  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  /** the copy's name: the level as the header names it, without the campaign's count */
  const copyName = () => (props.builtBy ? props.num : `${props.kind} ${props.num.replace(/ \/ \d+$/, '')}`);
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: copyName() }), def.rows, def.seed, !!def.powers, undefined, true);
    navigate(`/bubbles/editor/${copy.id}`);
  }
  /** The header's corner: Help, and before it the daily's results and, once won, a copy to edit */
  const headActions = (): HeadAction[] => [
    ...(showResults ? [{ icon: 'podium', label: t('results'), title: t('resultsTitle'), sfx: 'open', onClick: showResults }] : []),
    ...(canEdit() ? [{ icon: 'pencil', label: t('editCopyBtn'), title: t('editCopyTitle'), onClick: openInEditor }] : []),
  ];

  return (
    <>
      {/* the level in the header: its name, then what it is (difficulty, the goal for 3 stars) */}
      <GameHeader back={props.back} action={<HeadActions help={{ icon: 'help', label: t('help'), title: t('howTo'), sfx: 'open', onClick: openHelp }} actions={headActions()} more={t('more')} />} title={
        <div class="level-head">
          <h1 class="level-title"><span class="level-kind">{props.kind}</span> <span id="level-num">{props.num}</span></h1>
          <div class="level-facts">
            <span class="level-tier" data-tier={def.tier}>{tr('label.', def.label)} <span class="pips"><Pips tier={def.tier} /></span></span>
            <span id="goal" title={t('goalTitle', { n: fmt(limits.three) })}><Icon name="star" class="i star on" /> {t('goal', { n: fmt(limits.three) })}</span>
          </div>
        </div>
      } />

      {/* the player's own play: one pill, right above the meter and the board. The bubbles still in the cannon, the
          points so far (they give the stars) and the best score */}
      <div class="stats">
        <span><span>{t('left')}</span> <b ref={leftEl} classList={{ low: left() <= 3 }} style={{ 'min-width': `${leftDigits}ch` }}>{left()}</b></span>
        <Show when={L.goal === 'fireflies'}><span><span>{t('fireflies')}</span> <b class="flies">{state().left}</b></span></Show>
        <span><span>{t('points')}</span> <b class="score">{fmt(shown())}</b></span>
        <span><span>{t('best')}</span> <b>{save.best(def.id) != null ? fmt(save.best(def.id)!) : '–'}</b>{' '}
          <span class="stars small">
            <Show when={save.best(def.id) != null}><Stars n={stars()} /><Badges flawless={save.flawless(def.id)} optimal={save.optimal(def.id)} /></Show>
          </span>
        </span>
      </div>
      {/* the star meter: the points so far against the marks for one, two and three stars */}
      <StarMeter value={shown()} one={limits.one} two={limits.two} three={limits.three} label={t('points')} />
      {/* notes while playing, in a slot that keeps its height, empty or not: the board never moves */}
      <div class="notes">
        <Show when={state().left > 0 && left() > 0 && doomed()}>
          <span class="stuck" role="alert">
            <Icon name="alert" />
            <span>{t('doomed')}</span>
            <button type="button" data-sfx="none" onClick={undo}>{t('undo')}</button>
            <button type="button" data-sfx="none" onClick={restart}>{t('restart')}</button>
          </span>
        </Show>
        <Show when={state().left > 0 && left() > 0 && left() <= 3 && !doomed()}>
          <span class="low-note" role="status"><Icon name="alert" /> {left() === 1 ? t('lastBubble') : t('lowBubbles', { n: left() })}</span>
        </Show>
        <Show when={above() > 0}>
          <span class="above-note" role="status"><Icon name="chevron-up" /> {above() === 1 ? t('hidden1') : t('hidden', { n: above() })}</span>
        </Show>
      </div>

      <div id="stage" class="bubbles-stage" ref={stage}><canvas id="board" ref={canvas} /></div>

      {/* Below the board, as in Crates: the tools (Help, Swap) and the most used buttons (Undo, Restart) as two groups,
          each button an icon over its label, the most used on the hand's side (right, or left for the left-handed) */}
      <div class="playbar" ref={playbar} classList={{ 'left-handed': leftHanded() }}>
        <div class="groups">
          <div class="grp">
            <button type="button" data-sfx="none" title={t('swapTitle')} disabled={blocked() || over() || state().cur === state().next} onClick={swap}>
              <Icon name="shuffle" /><span class="lbl">{t('swap')}</span>
            </button>
            <Show when={L.powers}>
              {/* the power meter: fills with what falls; a charge (up to three) is a power-up to load */}
              <button type="button" class="power-btn" ref={powerBtn} aria-haspopup="menu" aria-expanded={picking()} data-sfx={armed() ? 'toggle' : 'open'} classList={{ ready: (state().charges ?? 0) > 0, armed: !!armed() }}
                title={(state().charges ?? 0) > 0 ? t('powerTitle', { n: METER }) : t('powerEmpty', { n: METER - (state().meter ?? 0) })}
                disabled={blocked() || over() || ((state().charges ?? 0) === 0 && !armed())} onClick={powerTapped}
                style={{ '--fill': String((state().charges ?? 0) >= MAX_CHARGES ? 1 : (state().meter ?? 0) / METER) }}>
                <span class="power-ring"><Icon name={armed() === 'fire' ? 'flame' : armed() === 'wild' ? 'palette' : armed() === 'blast' ? 'zap' : 'wand-sparkles'} /></span>
                <span class="lbl">{armed() ? t('powerCancel') : t('power')}<Show when={(state().charges ?? 0) > 0}> <b class="charges">{state().charges}</b></Show></span>
              </button>
            </Show>
          </div>
          <div class="grp" data-sfx="none">
            <button type="button" disabled={!history().length || !!win()} onClick={undo} aria-label={t('undo')}>
              <Icon name="undo-2" /><span class="lbl" aria-hidden="true">{t('undoShort')}</span>
            </button>
            <button type="button" class="restart" classList={{ armed: restartArmed() }} onClick={restartTapped}>
              <Icon name="rotate-ccw" />
              {/* both labels take up space, so the button keeps its width and its neighbours stay put */}
              <span class="lbl stack"><span aria-hidden={restartArmed()}>{t('restart')}</span><span aria-hidden={!restartArmed()}>{t('restartConfirm')}</span></span>
            </button>
          </div>
        </div>
        <Show when={picking() && !blocked()}>
          {/* a popover above the Power button: the page keeps its layout */}
          <div class="power-pick" role="menu" aria-label={t('power')} ref={pickEl} style={{ left: `${pickAt()}px` }}>
          {POWERS.map((k, n) => (
            <button type="button" role="menuitem" data-sfx="none" onClick={() => arm(k)} title={t('powerText.' + k)}>
              <Icon name={k === 'fire' ? 'flame' : k === 'wild' ? 'palette' : 'zap'} /><span>{t('power.' + k)}</span><kbd>{n + 1}</kbd>
            </button>
          ))}
          </div>
        </Show>
      </div>
      <p class="hint">{touchScreen() ? t('touchHint') : t('hint')}</p>

      <Show when={win()} keyed>
        {(w) => (
          <div class="overlay">
            <div class="dialog win-dialog" data-stars={w.stars}>
              <WinSounds stars={w.stars} flawless={w.flawless} optimal={w.optimal} />
              <h2 class="win-title">{t(w.optimal ? 'win.optimal' : w.flawless ? 'win.flawless' : 'win.' + w.stars)}</h2>
              <div class="win-rating">
                <div class="stars big"><Stars n={w.stars} /></div>
                <Show when={w.flawless}><div class="win-badge"><Icon name="badge-check" class="badge" label={t('flawless')} /></div></Show>
                <Show when={w.optimal}><div class="win-badge optimal stacked"><Icon name="badge-star" class="badge optimal" label={t('optimal')} /></div></Show>
              </div>
              <div class="win-stats">
                {/* the points (the shots left in them), what three stars take, and the shots against the best known */}
                <div class="stat"><b>{fmt(w.score)}</b><span>{t('points')}</span></div>
                <div class="stat" classList={{ ok: w.stars === 3 }}><b>{fmt(limits.three)}</b><span>{t('for3')}</span></div>
                <div class="stat" classList={{ ok: w.shots <= def.par }}><b>{w.shots} / {def.par}</b><span>{t('shotsPar')}</span></div>
              </div>
              <Show when={w.bonus > 0}><p class="muted small win-bonus">{t('win.bonus', { n: (def.shots - w.shots), p: fmt(w.bonus) })}</p></Show>
              <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
              {/* the texts and their order follow Crates' win dialog */}
              <p>{w.beyond ? t('win.textBeyond')
                : w.optimal ? t('win.textBoth')
                : w.flawless ? t('win.textFlawless')
                : w.shots <= def.par && !w.hadOptimal ? t('win.textOptimal')
                : w.stars === 3 && !w.hadFlawless ? t('win.textBadge')
                : w.stars === 3 && !w.hadOptimal ? t('win.textOptimalHint', { n: def.par })
                : w.stars < 3 ? t('win.textStars', { n: fmt(limits.three), b: SHOT_BONUS }) : ''}</p>
              <div class="row">
                <button type="button" class="win-back" aria-label={(props.back ?? LEVELS_BACK()).label} title={(props.back ?? LEVELS_BACK()).label} onClick={() => navigate((props.back ?? LEVELS_BACK()).href)}><Icon name="arrow-left" /> <span>{(props.back ?? LEVELS_BACK()).label}</span></button>
                <button type="button" data-sfx="none" onClick={restart}>{t('replay')}</button>
                <Show when={showResults}>{(open) => <button type="button" onClick={() => open()()}><Icon name="podium" /> {t('results')}</button>}</Show>
                <Show when={props.onNext}>{(next) => <button type="button" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={() => next()()}>{props.nextLabel ?? t('nextLevel')}</button>}</Show>
              </div>
            </div>
          </div>
        )}
      </Show>
      <Show when={lost()}>
        <div class="overlay">
          <div class="dialog">
            <h2>{short() != null ? t('shortTitle') : t('lostTitle')}</h2>
            <p>{short() != null ? t('shortText', { n: fmt(short()!), m: fmt(limits.one) })
              : L.goal === 'fireflies' ? (state().left === 1 ? t('lostFlies1') : t('lostFlies', { n: state().left }))
              : state().left === 1 ? t('lostText1') : t('lostText', { n: state().left })}</p>
            <div class="row">
              <button type="button" data-sfx="none" onClick={undo}><Icon name="undo-2" /> {t('undoLast')}</button>
              <button type="button" data-sfx="none" class="primary" ref={(el) => queueMicrotask(() => el.focus())} onClick={restart}><Icon name="rotate-ccw" /> {t('tryAgain')}</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={help()} keyed>
        {(h) => <HelpDialog basics={h.basics} feats={h.feats} review={h.review} much={h.much} onClose={closeHelp} />}
      </Show>
      <Show when={results() && props.daily}>
        {(date) => <ResultsDialog date={date()} title={formatDate(date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} onClose={() => setResults(false)} />}
      </Show>
    </>
  );
}
