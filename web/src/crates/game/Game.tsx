// One level on screen. A new level is a new instance, so everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink, type BackTo } from '../../shared/BackLink';
import { christmasDays, holiday, now } from '../../shared/holiday';
import { Icon } from '../../shared/Icon';
import { HeadActions, type HeadAction } from '../../shared/HeadActions';
import { filterIn, filterQuery } from '../../shared/LevelFilters';
import { missing } from '../hub/filters';
import { DIR_LIST, laserRefusal, pullsHeld, starLimits } from '../core/engine.js';
import { tipLimit } from '../core/hint.js';
import { createAttemptTracker } from '../achievements';
import { achievements } from '../../achievements/store';
import { signInEnabled } from '../../shared/account';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { moveSounds } from './sounds';
import { formatDate, titleDate } from '../dates';
import { GeneratingDialog } from '../GeneratingDialog';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { localToday } from '../state/daily';
import { endless } from '../state/endless';
import { mine } from '../state/mine';
import { controlsTutorial, dpadShown, leftHanded, touchScreen } from '../state/prefs';
import { testing } from '../state/testing';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';
import { bindInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';
import { setDeco } from './paint.js';
import { eggCell, eggs, huntYear } from '../state/eggs';
import { wardrobe } from '../state/outfit';
import { years } from '../state/year';
import { createSession, type Dir } from './session';
import { ResultsDialog } from './ResultsDialog';
import { createStuckDetector } from './stuck';
import { stats } from './stats';
import { StatsOverlay } from './StatsOverlay';
import { boardKey, createTipFinder, type Tip } from './tips';
import { CONTROLS, TutorialDialog } from './TutorialDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import { WinDialog, type Win } from './WinDialog';

export type GameLevel =
  | { mode: 'campaign'; def: LevelDef; list: LevelDef[]; index: number }
  | { mode: 'endless'; def: LevelDef }
  /** experiment: an own level without a known solution, played to try things out (nothing is recorded) */
  | { mode: 'mine'; def: LevelDef; experiment?: 'unsolvable' | 'unknown' }
  | { mode: 'shared'; def: LevelDef; author: string }
  /** a daily challenge, date 'YYYY-MM-DD' */
  | { mode: 'daily'; def: LevelDef; date: string }
  /** a holiday level; next: the id of the holiday's next level, if it is open; past: the holiday is over */
  | { mode: 'holiday'; def: LevelDef; next?: string; past?: boolean };

const BACK = {
  campaign: { href: '/crates', label: 'tabLevels' },
  endless: { href: '/crates#endless', label: 'tabEndless' },
  mine: { href: '/crates#workshop', label: 'tabWorkshop' },
  shared: { href: '/crates#workshop', label: 'tabWorkshop' },
  daily: { href: '/crates#daily', label: 'tabDaily' },
  holiday: { href: '/crates', label: 'tabLevels' },
};

/** Where the way back from a level leads, before the page it was opened from (see BackLink): the overview tab it is on. */
const backOf = (mode: keyof typeof BACK, back?: BackTo): BackTo => {
  const b = back ?? BACK[mode];
  return { href: mode === 'campaign' && !back ? `${b.href}${filterQuery()}` : b.href, label: t(b.label) }; // the filter it was opened with
};

/** title: what stands between the way back and the actions (the level, while playing); "Crates" without one. */
export function GameHeader(props: { mode: keyof typeof BACK; action?: JSX.Element; back?: BackTo; title?: JSX.Element }) {
  const back = () => backOf(props.mode, props.back);
  return (
    <header>
      <BackLink href={back().href} label={back().label} />
      <Show when={props.title} fallback={<h1>Crates</h1>}>{props.title}</Show>
      <Show when={props.action} fallback={<span class="head-spacer" aria-hidden="true" />}>{props.action}</Show>
    </header>
  );
}

/** The name a copy of a level gets in the editor. */
function nameOf(level: GameLevel): string {
  if (level.mode === 'campaign') return t('levelNo', { n: level.index + 1 });
  if (level.mode === 'endless') return t('endlessNo', { n: level.def.n });
  if (level.mode === 'daily') return t('dailyNo', { date: level.date });
  return level.def.name ?? t('levelNo', { n: level.def.n });
}

export function Game(props: { level: GameLevel }) {
  const level = props.level;
  const def = level.def;
  const navigate = useNavigate();
  const session = createSession(def);
  const [stuck, setStuck] = createSignal(false);
  const [tutorial, setTutorial] = createSignal<{ features: string[]; review?: boolean; much?: Much } | null>(null);
  const [win, setWin] = createSignal<Win | null>(null);
  const [generating, setGenerating] = createSignal(false);
  // Magnets: with pull mode on, the next move pulls the box behind the player (Shift + direction does the same once)
  const hasPull = (session.L.mech as string[]).includes('pull');
  const pulls = () => (hasPull ? pullsHeld(session.L, session.state()) : 0);
  const [pullMode, setPullMode] = createSignal(false);
  const togglePull = () => { if (pulls() > 0 && !session.won()) setPullMode((v) => !v); else setPullMode(false); };
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement, dpad!: HTMLDivElement, movesEl!: HTMLElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  // The tip's bulb glows on and off, timed by the board's frames: a CSS animation would update the screen at its full
  // rate (up to 120 times a second) while the board idles at 24.
  let tipBtn: HTMLButtonElement | undefined, bulb = '';
  const pulse = (ms: number) => {
    const v = (0.5 - 0.5 * Math.cos((ms / 2400) * 2 * Math.PI)).toFixed(2);
    if (reducedMotion || !tipBtn || v === bulb) return;
    bulb = v;
    tipBtn.style.setProperty('--bulb', v);
  };
  let winTimer: ReturnType<typeof setTimeout> | undefined;
  // what this level counts for the achievements: only the game's own levels (campaign, endless, daily, holiday), never
  // one a player built (their own or a shared one)
  const tracker = level.mode === 'mine' || level.mode === 'shared' ? null : createAttemptTracker(session.L);
  const detector = createStuckDetector((v) => { if (v && !stuck()) sfx('stuck'); setStuck(v); renderer?.setStuck(v); if (v) tracker?.stuck(); });

  // Tips: every attempt at a Hard or harder level allows a few (tipLimit). A win after a tip counts as assisted. A
  // restart is a fresh attempt: the tips come back and a win without one counts in full.
  const tips = createTipFinder();
  const [tip, setTipSignal] = createSignal<{ tip: Tip; board: string } | null>(null);
  const [tipBusy, setTipBusy] = createSignal(false);
  const [tipNote, setTipNote] = createSignal<string | null>(null);
  const [tipUsed, setTipUsed] = createSignal(false);
  let tipRequest = 0;
  const [tipsTaken, setTipsTaken] = createSignal(0); // in this attempt
  // testing mode: unlimited tips on every level
  // an own level without a known solution: no stuck warnings, no tips, nothing recorded
  const experiment = level.mode === 'mine' ? level.experiment : undefined;
  const [experimentWon, setExperimentWon] = createSignal(false);
  const tipsAllowed = () => (experiment ? 0 : testing() ? Infinity : tipLimit(def.par, def.tier));
  const tipsLeft = () => Math.max(0, tipsAllowed() - tipsTaken());
  const tipTitle = () => (tipsLeft() === Infinity ? t('tipUnlimited') : tipsLeft() > 1 ? t('tipLeft', { n: tipsLeft() }) : tipsLeft() === 1 ? t('tipLeft1') : t('tipNone'));
  const setTip = (v: { tip: Tip; board: string } | null) => { setTipSignal(v); renderer?.setTip(v?.tip ?? null); };
  const cancelTip = () => { tipRequest++; setTipBusy(false); setTipNote(null); };

  async function askTip() {
    if (tutorial() || win() || session.won() || tipBusy() || tip() || tipsLeft() <= 0) return;
    if (stuck()) { setTipNote(t('tipStuck')); return; }
    const req = ++tipRequest, state = session.state();
    setTipBusy(true);
    setTipNote(t('tipThinking'));
    const r = await tips.find(def.rows, state);
    if (req !== tipRequest) return; // a move, undo or restart came first
    setTipBusy(false);
    if (r.status !== 'ok') { setTipNote(t(r.status === 'stuck' ? 'tipStuck' : 'tipFailed')); return; }
    setTipsTaken((n) => n + 1);
    setTipUsed(true);
    setTipNote(t('tipShown'));
    sfx('tip');
    setTip({ tip: r.tip, board: boardKey(state) });
  }

  /** After a move or an undo: the tip stays while the boxes, keys and holes are as they were, and its walk shortens. */
  function followTip(ev?: { teleport: boolean }) {
    if (tipBusy()) cancelTip();
    const cur = tip();
    if (!cur) { setTipNote(null); return; }
    const st = session.state();
    if (ev?.teleport || boardKey(st) !== cur.board || (cur.tip.kind === 'walk' && st.p === cur.tip.to)) {
      setTip(null);
      setTipNote(null);
      return;
    }
    const at = cur.tip.route.indexOf(st.p);
    setTip({ ...cur, tip: { ...cur.tip, route: at >= 0 ? cur.tip.route.slice(at) : [] } });
  }

  // Easter: a campaign level may hide an egg (state/eggs.ts); walking onto it finds it
  const hunt = level.mode === 'campaign' ? huntYear() : null;
  const eggAt = hunt != null && !eggs.has(hunt, def.id) ? eggCell(def.id, session.L, hunt) : -1;
  let eggLeft = eggAt >= 0;
  const [eggNote, setEggNote] = createSignal<string | null>(null);
  let eggTimer: ReturnType<typeof setTimeout> | undefined;
  function lookForEgg() {
    if (!eggLeft || session.state().p !== eggAt) return;
    eggLeft = false;
    renderer!.findEgg();
    sfx('found');
    setEggNote(t('eggFound', { n: eggs.find(hunt!, def.id) }));
    clearTimeout(eggTimer);
    eggTimer = setTimeout(() => setEggNote(null), 4000);
  }

  // own and shared levels and daily challenges stand alone: nothing comes after them; a holiday's levels lead to the next
  const single = level.mode === 'mine' || level.mode === 'shared' || level.mode === 'daily' || level.mode === 'holiday';
  const [results, setResults] = createSignal(false);
  const showResults = level.mode === 'daily' && signInEnabled() ? () => setResults(true) : undefined;
  // a campaign level opened from a filtered overview (?filter=…): "Next" leads to the next open level that still passes
  // the filter, keeping it (asked once the level is won: it may have opened the next one)
  const filter = filterIn(typeof location === 'undefined' ? '' : location.search);
  const nextIndex = () => {
    if (level.mode !== 'campaign') return -1;
    if (filter === 'all') return level.index + 1 < level.list.length ? level.index + 1 : -1;
    const { list, index } = level;
    return list.findIndex((l, k) => k > index && (testing() || save.isPlayable(list, k)) && missing(filter, l));
  };
  const last = () => (level.mode === 'holiday' ? !level.next : single || (level.mode === 'campaign' && nextIndex() < 0));
  const nextLabel = t(level.mode === 'endless' ? 'newLevel' : 'nextLevel');

  // On a touch screen Restart takes two taps (a stray tap on it should not throw away the moves made)
  const [restartArmed, setRestartArmed] = createSignal(false);
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  const disarmRestart = () => { clearTimeout(restartTimer); setRestartArmed(false); };
  function restartTapped() {
    if (!touchScreen() || session.moves() === 0 || restartArmed()) { start(); return; }
    setRestartArmed(true);
    restartTimer = setTimeout(disarmRestart, 3000);
  }

  function start() {
    stopJingle();
    if (session.moves() > 0) sfx('restart');
    disarmRestart();
    clearTimeout(winTimer);
    setWin(null);
    cancelTip();
    setTip(null);
    setTipsTaken(0);
    setTipUsed(false);
    session.restart();
    tracker?.start();
    setPullMode(false);
    setExperimentWon(false);
    if (!experiment) detector.init(session.L, def.rows);
    const h = holiday();
    setDeco(h, wardrobe.worn(), h === 'christmas' && christmasDays(now()));
    renderer!.load(session.L, session.state());
    renderer!.setEgg(eggLeft ? eggAt : -1);
    const fresh = ['basic', ...session.L.mech, controlsTutorial()].filter((f) => !save.seen(f)); // the controls last
    // outside the campaign, a level with much the player has not met asks first whether to learn it there (not a level
    // of their own making)
    const tiles = fresh.filter((f) => f !== 'basic' && !CONTROLS.includes(f)).length;
    const much = props.level.mode !== 'campaign' && props.level.mode !== 'mine' && tiles >= MUCH
      ? { what: t('muchWhat', { n: tiles }), leave: () => navigate(`/crates${filterQuery()}`) } : undefined;
    if (fresh.length) setTutorial({ features: fresh, much });
  }

  function won() {
    setTip(null);
    setTipNote(null);
    if (experiment) { setExperimentWon(true); renderer!.win(1); jingle('win', reducedMotion ? 0 : 0.15); return; }
    const hadOptimal = save.optimal(def.id);
    const onTime = level.mode === 'daily' && level.date === localToday(); // won on the challenge's own day
    const result = save.recordWin(def, session.moves(), session.usedUndo(), tipUsed(), onTime);
    tracker?.win({ def, moves: session.moves(), usedUndo: session.usedUndo(), usedTip: tipUsed(), flawless: result.flawless });
    const hadBadge = save.flawless(def.id);
    years.record(now(), { id: def.id, moves: session.moves(), stars: result.stars, flawless: result.flawless, optimal: result.optimal });
    const outfit = wardrobe.earn(holiday());
    // a new outfit is told like an achievement: a toast on top, not in the win dialog
    if (outfit) achievements.push({ notice: { icon: 'shirt', kicker: t('outfitNew'), title: t('outfit.' + outfit), text: t('outfitText'), href: '/settings' } });
    detector.check(session.state(), false, true);
    renderer!.win(result.stars);
    jingle('win', reducedMotion ? 0 : 0.15);
    winTimer = setTimeout(() => setWin({
      moves: session.moves(), par: def.par, stars: result.stars, flawless: result.flawless, hadBadge, optimal: result.optimal, hadOptimal,
      assisted: tipUsed(),
      newBest: result.isBest && result.hadBest, last: last(), nextLabel,
    }), reducedMotion ? 0 : 700);
  }

  function move(dir: Dir, shift = false) {
    if (tutorial()) return;
    const parentStuck = detector.isStuck();
    const pull = (pullMode() || shift) && pulls() > 0;
    const before = session.state();
    const ev = session.move(dir, pull);
    if (!ev) {
      if (session.won()) return;
      const why = laserRefusal(session.L, session.state(), DIR_LIST.indexOf(dir) + (pull ? 4 : 0)); // a beam would hit the player
      if (why) { renderer!.zap(dir, why); sfx('zap'); } else { renderer!.bump(dir); sfx('bump'); }
      return;
    }
    if (pull || pulls() <= 0) setPullMode(false);
    disarmRestart();
    renderer!.show(session.state(), ev, dir);
    for (const s of moveSounds(session.L, before, session.state(), ev, reducedMotion ? 0 : 0.11)) sfx(s.id, s); // 0.11 s per cell, as the renderer moves
    tracker?.move(ev);
    lookForEgg();
    followTip(ev);
    if (session.won()) won();
    else if (!experiment) detector.check(session.state(), parentStuck, false);
  }

  const afterUndo = () => {
    renderer!.show(session.state());
    followTip();
    if (!experiment) detector.check(session.state(), false, false);
  };
  const undo = () => { if (session.canUndo()) { session.undo(); sfx('undo'); tracker?.undo(); setPullMode(false); afterUndo(); } };
  const undoToSafe = () => {
    const before = session.moves();
    session.undoWhile((s) => detector.verdictOf(s) === 'stuck');
    if (before > session.moves()) sfx('undo');
    if (before > session.moves()) tracker?.undo(before - session.moves());
    afterUndo();
  };

  function next() {
    if (level.mode === 'campaign') { const k = nextIndex(); if (k >= 0) navigate(`/crates/level/${k + 1}${filterQuery(filter)}`); }
    else if (level.mode === 'holiday') { if (level.next) navigate(`/crates/holiday/${level.next}`); }
    else { setWin(null); setGenerating(true); }
  }

  const closeTutorial = () => {
    save.markSeen(tutorial()?.features ?? []);
    setTutorial(null);
  };

  onMount(() => {
    setMusic('crates');
    renderer = createRenderer(canvas, stage, { onFrame: pulse });
    const unbind = bindInput(canvas, dpad, {
      front: () => (tutorial() ? 'tutorial' : generating() ? 'generating' : results() ? 'dialog' : win() ? 'win' : 'board'),
      move,
      togglePull,
      undo,
      restart: start,
      tip: () => void askTip(),
      closeTutorial,
      player: () => renderer!.player(),
    });
    start();
    onCleanup(() => {
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      unbind();
      clearTimeout(winTimer);
      clearTimeout(restartTimer);
      clearTimeout(eggTimer);
      detector.destroy();
      tips.destroy();
      renderer!.destroy();
    });
  });

  // a small bump whenever the move counter changes
  createEffect(on(session.moves, () => {
    movesEl.classList.remove('bump');
    void movesEl.offsetWidth; // restart the CSS animation
    movesEl.classList.add('bump');
  }, { defer: true }));

  const number = level.mode === 'daily' ? titleDate(level.date, { day: 'numeric', month: 'short', year: 'numeric' })
    : single ? def.name ?? `#${def.n}` : level.mode === 'endless' ? `#${def.n}` : `${level.index + 1} / ${level.list.length}`;
  /** Room the moves count keeps: digits for twice the 3-star limit, so it does not change width with each move. */
  const movesDigits = String(Math.max(10, starLimits(def.par).three * 2)).length;
  /** The word before the name: what kind of level it is, where the name alone does not say. */
  const kind = level.mode === 'campaign' ? t('level') : level.mode === 'daily' ? t('tabDaily') : level.mode === 'endless' ? t('tabEndless') : '';

  // The editor: any level but an own one (its back link leads to the editor), once won, opens as a copy of its own,
  // marked as copied: the editor never shows its best solution. Test mode does not change it (it opens levels, it does
  // not win them), as in Bubbles and Hive.
  const canEdit = () => level.mode !== 'mine' && save.isDone(def);
  function openInEditor() {
    const check = { status: 'ok' as const, par: def.par, score: def.score, tier: def.tier, label: def.label, mech: [...def.mech] };
    const copy = mine.create(t('copyOf', { name: nameOf(level) }), def.rows, check, true);
    navigate(`/crates/editor/${copy.id}`);
  }
  const openHelp = () => setTutorial({ features: ['basic', ...session.L.mech, controlsTutorial()], review: true });
  /** The header's corner: Help, and before it the daily's results and, once won, a copy to edit */
  const headActions = (): HeadAction[] => [
    ...(showResults ? [{ icon: 'podium', label: t('results'), title: t('resultsTitle'), sfx: 'open', onClick: showResults }] : []),
    ...(canEdit() ? [{ icon: 'pencil', label: t('editCopyBtn'), title: t('editCopyTitle'), onClick: openInEditor }] : []),
  ];
  const stars = () => save.starsOf(def);
  const ownBack = level.mode === 'mine' ? { href: `/crates/editor/${def.id}`, label: 'editorTitle' } // its back link leads to the editor
    : level.mode === 'holiday' && level.past ? { href: '/crates#holidays', label: 'viewHolidays' } : undefined; // an earlier holiday's level: from Challenges, Holidays

  return (
    <>
      {/* the level in the header: its name, then what it is (difficulty, the goal for 3 stars) */}
      <GameHeader mode={level.mode} back={ownBack} title={
        <div class="level-head">
          <h1 class="level-title">
            <Show when={kind}><span class="level-kind">{kind}</span>{' '}</Show>
            <span id="level-num">{number}</span>
            <Show when={level.mode === 'shared' && level}>{(l) => <span class="level-by"> · {t('byAuthor', { name: l().author || t('anonymous') })}</span>}</Show>
          </h1>
          <Show when={!experiment}>
            <div class="level-facts">
              <span class="level-tier" data-tier={def.tier} title={t('difficulty', { n: def.score })}>{tr('label.', def.label)} <span class="pips"><Pips tier={def.tier} /></span></span>
              <span id="goal"><Icon name="star" class="i star on" /> {t('goal', { n: starLimits(def.par).three })}</span>
            </div>
          </Show>
        </div>
      } action={<HeadActions help={{ icon: 'help', label: t('help'), title: t('howTo'), sfx: 'open', onClick: openHelp }} actions={headActions()} more={t('more')} />} />

      {/* the player's own play: one pill, right above the notes and the board */}
      <div class="stats">
        <span><span>{t('moves')}</span> <b id="moves" ref={movesEl} style={{ 'min-width': `${movesDigits}ch` }}>{session.moves()}</b></span>
        <span><span>{t('best')}</span> <b id="best">{save.best(def.id) ?? '–'}</b>{' '}
          <span class="stars small">
            <Show when={save.best(def.id) != null}>
              <Stars n={stars()} assisted={save.assisted(def.id)} />
              <Badges flawless={save.flawless(def.id)} optimal={save.optimal(def.id)} />
              <Show when={save.assisted(def.id)}><TipMark /></Show>
            </Show>
          </span>
        </span>
      </div>
      {/* notes while playing, in a slot of their own that keeps its height (two lines), empty or not: neither the rows
          above nor the board ever move or change size while playing */}
      <div class="notes">
        <Show when={!stuck() && eggNote()}>
          <span class="egg-note" role="status">🥚 {eggNote()}</span>
        </Show>
        <Show when={!stuck() && !eggNote() && tipNote()}>
          <span class="tip-note" role="status"><Icon name="lightbulb" /> {tipNote()}</span>
        </Show>
        <Show when={experiment}>
          <span class="experiment-note" role="status"><Icon name="flask-conical" /> {t(experimentWon() ? 'expSolved' : experiment === 'unsolvable' ? 'expUnsolvable' : 'expUnknown')}</span>
        </Show>
        <Show when={stuck()}>
          <span class="stuck" role="alert">
            <Icon name="alert" />
            <span>{t('stuck')}</span>
            <button type="button" data-sfx="none" onClick={undoToSafe}>{t('stuckUndo')}</button>
          </span>
        </Show>
      </div>

      <div id="stage" ref={stage} classList={{ stuck: stuck() }}><canvas id="board" ref={canvas} /></div>
      <Show when={stats.on}><StatsOverlay /></Show>

      {/* Below the board: the tools (Help, Tip, Pull) and the most used buttons (Undo, Restart) as two groups, each button
          an icon over its label; the most used on the hand's side (right, or left for the left-handed: then all is
          mirrored). With the arrow buttons on, these sit on the thumb's side and the two groups stack beside them. */}
      <div class="playbar" classList={{ 'left-handed': leftHanded(), 'with-dpad': dpadShown() }}>
        <div class="groups">
          <div class="grp">
            <Show when={tipsAllowed() > 0}>
              <button type="button" data-sfx="none" class="tip-btn" ref={tipBtn} classList={{ busy: tipBusy() }} disabled={tipsLeft() <= 0 || session.won() || stuck() || tipBusy() || !!tip()}
                title={tipTitle()} aria-label={`${t('tip')}: ${tipTitle()}`} onClick={() => void askTip()}>
                <Icon name="lightbulb" /><span class="lbl">{t('tip')}</span>
                <span class="tip-count" aria-hidden="true">{tipsLeft() === Infinity ? '∞' : tipsLeft()}</span>
              </button>
            </Show>
            <Show when={hasPull}>
              <button type="button" data-sfx="toggle" class="pull-btn" classList={{ armed: pullMode() }} disabled={pulls() <= 0 || session.won()} aria-pressed={pullMode()}
                title={t('pullTitle')} onClick={togglePull}>
                <Icon name="magnet" /><span class="lbl">{t('pull')}</span>
                <span class="tip-count" aria-hidden="true">{pulls()}</span>
              </button>
            </Show>
          </div>
          <div class="grp" data-sfx="none">
            <button type="button" classList={{ alert: stuck() }} disabled={!session.canUndo()} onClick={undo} aria-label={t('undo')}><Icon name="undo-2" /><span class="lbl" aria-hidden="true">{t('undoShort')}</span></button>
            <button type="button" class="restart" classList={{ armed: restartArmed() }} onClick={restartTapped}>
              <Icon name="rotate-ccw" />
              {/* both labels take up space, so the button keeps its width and its neighbours stay put */}
              <span class="lbl stack"><span aria-hidden={restartArmed()}>{t('restart')}</span><span aria-hidden={!restartArmed()}>{t('restartConfirm')}</span></span>
            </button>
          </div>
        </div>

        <div class="dpad" data-sfx="none" classList={{ on: dpadShown() }} ref={dpad} aria-label={t('touch')}>
          {(['up', 'left', 'down', 'right'] as const).map((d) => (
            <button type="button" data-dir={d} aria-label={t('dir.' + d)}><Icon name={`chevron-${d}`} /></button>
          ))}
        </div>
      </div>

      <p class="hint">{t('hint')}</p>

      <Show when={win()} keyed>{(w) => <WinDialog win={w} level={def} rate={level.mode !== 'mine'} back={backOf(level.mode, ownBack)} onAgain={start} onNext={next} onResults={showResults} />}</Show>
      <Show when={results() && level.mode === 'daily' && level}>
        {(l) => <ResultsDialog date={l().date} title={formatDate(l().date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} onClose={() => setResults(false)} />}
      </Show>
      <Show when={tutorial()} keyed>{(x) => <TutorialDialog features={x.features} review={x.review} much={x.much} onClose={closeTutorial} />}</Show>
      <Show when={generating()}>
        <GeneratingDialog settings={endless.nextFor(def)} onDone={(d) => navigate(`/crates/endless/${d.id}`)} onClose={() => setGenerating(false)} />
      </Show>
    </>
  );
}
