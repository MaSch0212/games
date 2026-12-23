// One level of Bubbles on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { closesHelp } from '../../shared/dialog-keys';
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { Icon } from '../../shared/Icon';
import { mine } from '../state/mine';
import { filterQuery } from '../../shared/LevelFilters';
import { playLayout } from '../../shared/layout';
import type { LevelPage } from '../../shared/page';
import { kept } from '../../shared/play/kept';
import { LostCard } from '../../shared/play/LostCard';
import { useOthers } from '../../shared/play/Others';
import { OverLevel } from '../../shared/play/OverLevel';
import { PlayFrame, Tool, Value } from '../../shared/play/PlayFrame';
import { ToolBubble } from '../../shared/play/ToolBubble';
import { WinDialog, type WinProps } from '../../shared/play/WinDialog';
import { leftHanded } from '../../shared/prefs';
import { overlayOpen } from '../../shared/ui/overlay';
import { Badges, Stars } from '../../shared/ui/Signs';
import { canPower, colorOf, featuresOf, finalScore, initialState, isWon, loadLevel, METER, POWERS, shoot, SHOT_BONUS, shotsLeft, starLimits, starsFor, swapped } from '../core/engine.js';
import { t, tr } from '../i18n';
import type { BubbleLevel } from '../levels';
import { achievements } from '../../achievements/store';
import { holiday, now } from '../../shared/holiday';
import { signInEnabled } from '../../shared/account';
import { localToday } from '../../crates/state/daily';
import { t as cratesT } from '../../crates/i18n';
import { wardrobe } from '../../crates/state/outfit';
import { levelWon, shotDone, undone } from '../achievements';
import { save } from '../state/save';
import { attachInput } from './input';
import { createRenderer, reducedMotion, rowsAbove } from './renderer.js';
import { onBoardFrame } from '../../shared/frames';
import { HelpDialog } from './HelpDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import { PowerButton, PowerPicker } from './Power';
import { replay, shotStep, undoStep } from './replay';
import { StarMeter } from './StarMeter';
import './board.css';

type State = ReturnType<typeof initialState>;
/** The levels left in the middle, by id. `rows`: a level that was changed since starts over. */
type Kept = { steps: string[]; rows: string; undone: boolean; swapped: boolean };
const play = kept('bubbles');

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

/** A score with thousands separators, in the page's language. */
const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);

/**
 * kind and num: the level in the head ("Level" "20", "Daily" "23 Dec"); full: num in full; by: its author or its year.
 * onNext: what "Next level" does (none: no such button). back: where the way back leads (the campaign's levels by
 * default). daily: the date of a daily challenge (a win on that day on this device is on time). builtBy: a level a player
 * built (the Workshop): it counts for no achievement, and nobody's results are shown.
 */
export function Game(props: { def: BubbleLevel; kind?: string; num: string; full?: string; by?: string; onNext?: () => void; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean }) {
  const def = props.def;
  const navigate = useNavigate();
  const L = loadLevel(def);
  const [state, setState] = createSignal<State>(initialState(L));
  const [history, setHistory] = createSignal<State[]>([]);
  const [usedUndo, setUsedUndo] = createSignal(false);
  const [usedSwap, setUsedSwap] = createSignal(false); // for the achievement of a win without a swap
  const [win, setWin] = createSignal<Pick<WinProps, 'title' | 'stars' | 'badges' | 'numbers' | 'best' | 'text'> | null>(null);
  const [menu, setMenu] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  /** which message is open, at its tool; a shot closes it */
  const [note, setNote] = createSignal<'doomed' | 'power' | 'ready' | null>(null);
  const others = signInEnabled() && !props.builtBy
    ? useOthers(() => `/api/bubbles/levels/${encodeURIComponent(def.id)}/results`, { result: (r) => t('pointsN', { n: fmt(r.points ?? 0) }), badges: [t('flawless'), t('optimal')] }) : undefined;
  const [lost, setLost] = createSignal(false);
  // proved that the shots left cannot win any more (core/stuck.js, in a worker, at any number of shots left): the message
  // opens by itself once with Undo and Restart, and its red button stays until there is a way again
  const [doomed, setDoomed] = createSignal(false);
  let stuckWorker: Worker | null = null, stuckId = 0;
  function checkStuck(st: ReturnType<typeof state>) {
    const before = doomed();
    setDoomed(false);
    const id = ++stuckId;
    const n = shotsLeft(L, st);
    if (typeof Worker === 'undefined' || st.left === 0 || n <= 0 || !Number.isFinite(n)) return;
    if (!stuckWorker) {
      stuckWorker = new Worker(new URL('../workers/stuck-worker.js', import.meta.url), { type: 'module' });
      stuckWorker.onmessage = (e) => {
        if (e.data.id !== stuckId || e.data.result !== 'lost' || doomed() || lost() || win()) return;
        setDoomed(true);
        if (!before) { sfx('stuck'); setNote('doomed'); }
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
  const [powerBtn, setPowerBtn] = createSignal<HTMLButtonElement>(), [doomedBtn, setDoomedBtn] = createSignal<HTMLButtonElement>();
  const charges = () => state().charges ?? 0, meter = () => state().meter ?? 0;
  function powerPressed() {
    if (armed()) { arm(null); return; }
    if (charges() > 0) { setNote(null); setPicking(true); } else setNote(note() === 'power' ? null : 'power');
  }
  let readyTimer = 0;
  /** A shot has earned one: its button says so for a moment. */
  function powerReady() {
    setNote('ready');
    clearTimeout(readyTimer);
    readyTimer = window.setTimeout(() => { if (note() === 'ready') setNote(null); }, 2600);
  }
  // A power-up to use: the button glows (--glow, 0-1) and the wand swings now and then (--wiggle, degrees); with three
  // bubbles left or fewer their plate pulses (--pulse),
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
    const btn = powerBtn();
    if (reducedMotion) return;
    if (low()) leftEl.style.setProperty('--pulse', (0.5 - 0.5 * Math.cos((ms / 1000) * 2 * Math.PI)).toFixed(2));
    if (!btn || !charges()) return;
    const glow = (0.5 - 0.5 * Math.cos((ms / 1300) * 2 * Math.PI)).toFixed(2), wiggle = wiggleAt((ms % 2600) / 2600).toFixed(1);
    if (glow + wiggle === powerShown) return;
    powerShown = glow + wiggle;
    btn.style.setProperty('--glow', glow);
    btn.style.setProperty('--wiggle', armed() ? '0' : wiggle);
  }));
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, leftEl!: HTMLDivElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let aim = 90;
  /** the board's size, for what stands on it (board.css) */
  const [size, setSize] = createSignal({ unit: 40, width: 0, height: 0, x: 0, y: 0 });

  const left = () => shotsLeft(L, state()), low = () => left() > 0 && left() <= 3 && state().left > 0;
  const limits = starLimits(def);
  const blocked = () => !!win() || lost() || !!help() || overlayOpen();
  /** Nothing more to shoot: the board is clear or the shots are used up (the last shot may still be on its way). */
  const done = () => state().left === 0 || shotsLeft(L, state()) <= 0;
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
  // The points on the meter: the board's points while playing; at a win the bonus for the shots left counts up on top.
  const [shown, setShown] = createSignal(0);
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
    if (blocked() || done()) return;
    const before = state();
    const power = armed() && canPower(L, before) ? armed() : null;
    const shot = shoot(L, before, aim, power);
    if (!shot) return;
    if (power) { setArmedSig(null); setPicking(false); } // the renderer takes it out of the cannon as it fires
    const no = ++shotNo;
    setHistory([...history(), before]);
    setState(shot.state); // the counters move at once
    steps.push(shotStep(aim, power));
    if (done()) play.clear(def.id); else keep();
    setNote(null);
    bump();
    checkStuck(shot.state);
    if (!props.builtBy) shotDone(shot);
    await renderer!.play(shot, shot.state);
    if (no !== shotNo) return; // a newer shot, an undo or a restart came first
    showState(shot.state, true);
    showScore(shot.state.score);
    if ((shot.state.charges ?? 0) > (before.charges ?? 0) - (power ? 1 : 0) && !done()) powerReady();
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
    if (blocked() || done() || state().cur === state().next) return;
    const s = swapped(state());
    setUsedSwap(true);
    steps.push('s');
    keep();
    setState(s);
    renderer?.swap(s);
  }

  // what was played so far, for the next visit; nothing before the first shot and after the last
  const rowsKey = `${def.seed} ${def.shots} ${def.rows.join('/')}`;
  let steps: string[] = [];
  const keep = () => {
    if (steps.some((x) => x !== 's')) play.store(def.id, { steps, rows: rowsKey, undone: usedUndo(), swapped: usedSwap() } satisfies Kept);
    else play.clear(def.id);
  };

  function clearShort() { clearTimeout(shortTimer); setShort(null); }

  function undo() {
    const h = history();
    if (!h.length || win()) return;
    shotNo++;
    clearShort();
    setHistory(h.slice(0, -1));
    setUsedUndo(true);
    steps = undoStep(steps);
    keep();
    setNote(null);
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
    shotNo++;
    steps = [];
    play.clear(def.id);
    setNote(null);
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
    const bonus = score - s.score, clean = r.stars === 3, par = def.par;
    const next = r.beyond ? t('win.textBeyond')
      : r.optimal ? t('win.textBoth')
      : r.flawless ? t('win.textFlawless')
      : s.shots <= par && !r.hadOptimal ? t('win.textOptimal')
      : clean && !r.hadFlawless ? t('win.textBadge')
      : clean && !r.hadOptimal ? t('win.textOptimalHint', { n: par })
      : !clean ? t('win.textStars', { n: fmt(limits.three), b: SHOT_BONUS }) : '';
    const w = {
      title: t(r.optimal ? 'win.optimal' : r.flawless ? 'win.flawless' : 'win.' + r.stars), stars: r.stars, best: r.isBest && r.hadBest,
      badges: { first: r.flawless ? t('flawless') : undefined, second: r.optimal ? t('optimal') : undefined },
      numbers: [{ value: fmt(score), name: t('winPoints'), good: clean, count: { to: score, text: fmt } }, { value: fmt(limits.three), name: t('for3'), good: clean }, { value: `${s.shots} / ${par}`, name: t('shotsPar'), good: s.shots <= par }],
      text: [next, clean && bonus > 0 ? t(left === 1 ? 'win.bonus1' : 'win.bonus', { n: left, p: fmt(bonus) }) : ''].filter(Boolean).join(' '),
    };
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

  // what was left in the middle goes on
  const back = play.load(def.id, (data) => { const k = data as Kept, b = k.rows === rowsKey ? replay(L, k.steps) : null; return b && { ...k, ...b, usedSwap: k.swapped }; });
  if (back) {
    steps = back.steps;
    setState(back.state); setHistory(back.history); setUsedUndo(back.undone); setUsedSwap(back.usedSwap); setShown(back.state.score);
  }

  onMount(() => {
    setMusic('bubbles');
    renderer = createRenderer(canvas, stage, L, { play: true, edges: () => playLayout() !== 'phone', tool: () => !!L.powers && playLayout() === 'desktop', onSize: setSize });
    showState(state());
    setAim(90);
    if (back) checkStuck(state());
    createEffect(on(leftHanded, () => renderer!.dress(), { defer: true }));
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked, aim: () => aim, setAim, fire: () => void fire(), swap,
      key: (e) => {
        if (help()) { if (closesHelp(e) && !overlayOpen()) { e.preventDefault(); closeHelp(); } return true; } // Enter: the focused button
        if (overlayOpen() && !picking()) return true;
        if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return true; }
        if (e.altKey || win()) return true;
        if (L.powers && /^[1-3]$/.test(e.key)) { e.preventDefault(); const k = POWERS[Number(e.key) - 1]; arm(armed() === k ? null : k); return true; }
        if (picking()) return true;
        if (e.key === 'Escape' && armed()) { e.preventDefault(); arm(null); return true; }
        switch (e.key) {
          case 'z': case 'Z': case 'Backspace': e.preventDefault(); undo(); return true;
          case 'r': case 'R': e.preventDefault(); restart(); return true;
        }
        return lost(); // Enter: the card's focused button
      },
    });
    onCleanup(() => {
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      detach();
      clearTimeout(readyTimer); clearTimeout(winTimer); clearTimeout(shortTimer);
      cancelAnimationFrame(countUp);
      renderer!.destroy();
    });
  });

  const openHelp = () => setHelp({ basics: true, feats, review: true });
  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  const named = () => [props.kind, props.full ?? props.num].filter(Boolean).join(' ');
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: [props.kind, props.num].filter(Boolean).join(' ') }), def.rows, def.seed, !!def.powers, undefined, true);
    navigate(`/bubbles/editor/${copy.id}`);
  }
  const way = props.back ?? LEVELS_BACK();
  const ask = { onRestart: restart, sure: () => history().length > 0 && !win() };
  const Power = (p: { floor?: boolean }) => (
    <PowerButton charges={charges()} meter={meter()} armed={armed()} open={picking()} floor={p.floor} disabled={!!win() || lost() || !!help() || done()} ref={setPowerBtn} onPress={powerPressed} />
  );

  return (
    <PlayFrame back={way} level={{ kind: props.kind, name: props.num, full: props.full, by: props.by, tier: def.tier, tierName: tr('label.', def.label) }}
      values={L.goal === 'fireflies' ? <Value icon={<i class="bubbles-fly" />} label={`${t('fireflies')}: ${state().left}`} value={String(state().left)} usual={String(initialState(L).left)} /> : undefined}
      meter={<StarMeter value={shown()} one={limits.one} two={limits.two} three={limits.three} label={t('points')} />}
      bar={<Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={restart} />}
      tools={<>
        <Show when={doomed() && !done()}>
          <Tool icon="alert" name={t('noWin')} kind="red" popup="dialog" expanded={note() === 'doomed'} sfx={note() === 'doomed' ? 'close' : 'open'} ref={setDoomedBtn} onClick={() => setNote(note() === 'doomed' ? null : 'doomed')} />
        </Show>
        <Show when={L.powers && playLayout() !== 'desktop'}><Power /></Show>
        <Tool icon="undo-2" name={t('undoShort')} label={t('undo')} keys="Z" kind="gold" disabled={!history().length || !!win()} sfx="none" onClick={undo} />
      </>}
      menuOpen={menu()} onMenu={(on) => { if (on) setNote(null); setMenu(on); }}
      menu={{
        goals: [{ icon: <Stars n={3} size={18} />, text: t('pointsN', { n: fmt(limits.three) }) }],
        best: save.best(def.id) == null ? null : {
          stars: <><Stars n={save.starsOf(def)} size={15} /><Badges size={18} first={save.flawless(def.id) ? t('flawless') : undefined} second={save.optimal(def.id) ? t('optimal') : undefined} /></>,
          text: t('pointsN', { n: fmt(save.best(def.id)!) }),
        },
        others, restart: ask, help: openHelp, edit: canEdit() ? openInEditor : undefined, resume: t('keepPlaying'), onApp: setOver,
      }}>
      <div class="bubbles-play" ref={stage} style={{ '--board': `${size().width}px` }}>
        <canvas ref={canvas} />
        <div class="bubbles-on" style={{ width: `${size().width}px`, height: `${size().height}px`, '--u': `${size().unit}px`, '--cx': `${size().x}px`, '--cy': `${size().y}px`, '--side': leftHanded() ? -1 : 1 }}>
          <Show when={above() > 0}><div class="bubbles-above" role="status"><Icon name="chevron-up" class="ui-i" />{above() === 1 ? t('hidden1') : t('hidden', { n: above() })}</div></Show>
          <div class="bubbles-left" ref={leftEl} classList={{ low: low() }}>{left()} <span>{t('left')}</span></div>
          <button type="button" class="bubbles-swap" data-sfx="none" title={t('swapTitle')} disabled={!!win() || lost() || !!help() || done() || state().cur === state().next} onClick={swap} onContextMenu={(e) => { e.preventDefault(); swap(); }}><span>{t('swap')}</span></button>
          <Show when={L.powers && playLayout() === 'desktop'}><Power floor /></Show>
        </div>
        <Show when={lost()}>
          <LostCard title={t(short() != null ? 'shortTitle' : 'lostTitle')} undo={undo} again={restart}
            text={short() != null ? t('shortText', { n: fmt(short()!), m: fmt(limits.one) })
              : `${L.goal === 'fireflies' ? (state().left === 1 ? t('lostFlies1') : t('lostFlies', { n: state().left })) : state().left === 1 ? t('lostText1') : t('lostText', { n: state().left })} ${playLayout() === 'phone-side' ? '' : t('lostHint')}`.trim()} />
        </Show>
      </div>

      <Show when={note() === 'doomed' && doomed() && !done()}>
        <ToolBubble anchor={doomedBtn()} kind="bad" icon="alert" live="assertive" onClose={() => setNote(null)}
          actions={[{ name: t('restart'), icon: 'rotate-ccw', sfx: 'none', onClick: restart }, { name: t('undoShort'), icon: 'undo-2', kind: 'gold', sfx: 'none', onClick: undo }]}><strong>{t('doomed')}</strong></ToolBubble>
      </Show>
      <Show when={note() === 'power' && !charges()}><ToolBubble anchor={powerBtn()} kind="tip" icon="wand-sparkles" onClose={() => setNote(null)}>{t('powerEmpty', { n: METER - meter() })}</ToolBubble></Show>
      <Show when={note() === 'ready' && charges() > 0}><ToolBubble anchor={powerBtn()} kind="good">{t('powerReady')}</ToolBubble></Show>
      <Show when={picking() && powerBtn()}>{(at) => <PowerPicker anchor={at()} charges={charges()} meter={meter()} onPick={arm} onClose={() => setPicking(false)} />}</Show>

      <Show when={win()} keyed>{(w) => (
        <WinDialog {...w} confetti="bubble" others={others} level={named()} back={way} again={restart} next={props.onNext ? { name: props.nextLabel ?? t('nextLevel'), onNext: props.onNext } : undefined} />
      )}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="bubbles" onClose={() => { setOver(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>
        {(h) => <HelpDialog basics={h.basics} feats={h.feats} review={h.review} much={h.much} onClose={closeHelp} />}
      </Show>
    </PlayFrame>
  );
}
