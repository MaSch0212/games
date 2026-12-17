// One level of Bubbles on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { Icon } from '../../shared/Icon';
import { leftHanded, setLeftHanded } from '../../sokoban/state/prefs';
import { initialState, isWon, loadLevel, shoot, shotsLeft, starLimits, swapped } from '../core/engine.js';
import { t, tr } from '../i18n';
import type { BubbleLevel } from '../levels';
import { Badges, Pips, Stars } from '../Stars';
import { save } from '../state/save';
import { createRenderer, reducedMotion, rowsAbove } from './renderer.js';

type State = ReturnType<typeof initialState>;
type Win = { left: number; shots: number; stars: number; flawless: boolean; hadFlawless: boolean; optimal: boolean; hadOptimal: boolean; beyond: boolean; newBest: boolean };

/** title: what stands between the way back and the right edge (the level, while playing); "Bubbles" without one. */
export function GameHeader(props: { title?: JSX.Element }) {
  return (
    <header>
      <BackLink href="/bubbles" label={t('tabLevels')} />
      <Show when={props.title} fallback={<h1>{t('title')}</h1>}>{props.title}</Show>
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
  const blocked = () => !!win() || lost() || help();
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
  /** The fewest shots of a win (the save keeps the most bubbles left, the same thing counted the other way). */
  const bestShots = () => { const b = save.best(def.id); return b == null ? null : def.shots - b; };

  function setAim(deg: number) {
    aim = Math.min(171, Math.max(9, deg));
    renderer?.setAim(aim);
  }

  /** Fires at once, also while the last shot is still on screen: that one jumps to its end. */
  async function fire() {
    if (blocked() || over()) return;
    const before = state();
    const shot = shoot(L, before, aim);
    if (!shot) return;
    const no = ++shotNo;
    setHistory([...history(), before]);
    setState(shot.state); // the counters move at once
    bump();
    await renderer!.play(shot, shot.state);
    if (no !== shotNo) return; // a newer shot, an undo or a restart came first
    showState(shot.state, true);
    if (isWon(shot.state)) won();
    else if (shotsLeft(L, shot.state) <= 0) setLost(true);
  }

  function swap() {
    if (blocked() || over() || state().cur === state().next) return;
    const s = swapped(state());
    setState(s);
    renderer?.swap(s);
  }

  function undo() {
    const h = history();
    if (!h.length || win()) return;
    shotNo++;
    setHistory(h.slice(0, -1));
    setUsedUndo(true);
    setLost(false);
    showState(h[h.length - 1]);
  }

  function restart() {
    clearTimeout(restartTimer);
    setRestartArmed(false);
    shotNo++;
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
    const w = { left: left(), shots: def.shots - left(), stars: r.stars, flawless: r.flawless, hadFlawless: r.hadFlawless, optimal: r.optimal, hadOptimal: r.hadOptimal, beyond: r.beyond, newBest: r.isBest && r.hadBest };
    setTimeout(() => setWin(w), reducedMotion ? 0 : 500);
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
      {/* the level in the header: its name, then what it is (difficulty, the goal for 3 stars) */}
      <GameHeader title={
        <div class="level-head">
          <h1 class="level-title"><span class="level-kind">{t('level')}</span> <span id="level-num">{props.index + 1} / {props.list.length}</span></h1>
          <div class="level-facts">
            <span class="level-tier" data-tier={def.tier}>{tr('label.', def.label)} <span class="pips"><Pips tier={def.tier} /></span></span>
            <span id="goal" title={t('goalTitle', { n: def.shots - limits.three })}><Icon name="star" class="i star on" /> {t('goal', { n: def.shots - limits.three })}</span>
          </div>
        </div>
      } />

      {/* the player's own play: one pill, right above the notes and the board. Shots made (what the goal, the best and
          the stars count, like Sokoban's moves) and the bubbles still in the cannon */}
      <div class="stats">
        <span><span>{t('shots')}</span> <b style={{ 'min-width': `${leftDigits}ch` }}>{def.shots - left()}</b></span>
        <span><span>{t('left')}</span> <b ref={leftEl} classList={{ low: left() <= 3 }} style={{ 'min-width': `${leftDigits}ch` }}>{left()}</b></span>
        <span><span>{t('best')}</span> <b>{bestShots() ?? '–'}</b>{' '}
          <span class="stars small">
            <Show when={save.best(def.id) != null}><Stars n={stars()} /><Badges flawless={save.flawless(def.id)} optimal={save.optimal(def.id)} /></Show>
          </span>
        </span>
      </div>
      {/* notes while playing, in a slot that keeps its height, empty or not: the board never moves */}
      <div class="notes">
        <Show when={state().left > 0 && left() > 0 && left() <= 3}>
          <span class="low-note" role="status"><Icon name="alert" /> {left() === 1 ? t('lastBubble') : t('lowBubbles', { n: left() })}</span>
        </Show>
        <Show when={above() > 0}>
          <span class="above-note" role="status"><Icon name="chevron-up" /> {above() === 1 ? t('hidden1') : t('hidden', { n: above() })}</span>
        </Show>
      </div>

      <div id="stage" class="bubbles-stage" ref={stage}><canvas id="board" ref={canvas} /></div>

      {/* Below the board, as in Sokoban: the tools (Help, Swap) and the most used buttons (Undo, Restart) as two groups,
          each button an icon over its label, the most used on the hand's side (right, or left for the left-handed) */}
      <div class="playbar" classList={{ 'left-handed': leftHanded() }}>
        <div class="groups">
          <div class="grp">
            <button type="button" aria-label={t('howTo')} onClick={() => setHelp(true)}><Icon name="help" /><span class="lbl">{t('help')}</span></button>
            <button type="button" title={t('swapTitle')} disabled={blocked() || over() || state().cur === state().next} onClick={swap}>
              <Icon name="shuffle" /><span class="lbl">{t('swap')}</span>
            </button>
          </div>
          <div class="grp">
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
      </div>
      <p class="hint">{touchScreen() ? t('touchHint') : t('hint')}</p>

      <Show when={win()} keyed>
        {(w) => (
          <div class="overlay">
            <div class="dialog win-dialog" data-stars={w.stars}>
              <h2 class="win-title">{t(w.optimal ? 'win.optimal' : w.flawless ? 'win.flawless' : 'win.' + w.stars)}</h2>
              <div class="win-rating">
                <div class="stars big"><Stars n={w.stars} /></div>
                <Show when={w.flawless}><div class="win-badge"><Icon name="badge-check" class="badge" label={t('flawless')} /></div></Show>
                <Show when={w.optimal}><div class="win-badge optimal stacked"><Icon name="badge-star" class="badge optimal" label={t('optimal')} /></div></Show>
              </div>
              <div class="win-stats">
                {/* like Sokoban's (moves, best possible, for 3 stars), in shots: three stars is the same as bubbles left */}
                <div class="stat"><b>{w.shots}</b><span>{t('shots')}</span></div>
                <div class="stat"><b>{def.par}</b><span>{t('bestPossible')}</span></div>
                <div class="stat" classList={{ ok: w.stars === 3 }}><b>≤ {def.shots - limits.three}</b><span>{t('for3')}</span></div>
              </div>
              <Show when={w.newBest}><div class="win-tag">{t('newBest')}</div></Show>
              {/* the texts and their order follow Sokoban's win dialog */}
              <p>{w.beyond ? t('win.textBeyond')
                : w.optimal ? t('win.textBoth')
                : w.flawless ? t('win.textFlawless')
                : w.shots <= def.par && !w.hadOptimal ? t('win.textOptimal')
                : w.stars === 3 && !w.hadFlawless ? t('win.textBadge')
                : w.stars === 3 && !w.hadOptimal ? t('win.textOptimalHint', { n: def.par })
                : w.stars < 3 ? t('win.textStars', { n: def.shots - limits.three }) : ''}</p>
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
