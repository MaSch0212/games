// One level on screen. A new level is a new instance, so everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { BackLink, type BackTo } from '../../shared/BackLink';
import { christmasDays, holiday, now } from '../../shared/holiday';
import { Icon } from '../../shared/Icon';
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
import type { LevelPage } from '../../shared/page';
import { ArrowPad } from '../../shared/play/ArrowPad';
import { kept } from '../../shared/play/kept';
import { useOthers } from '../../shared/play/Others';
import { OverLevel } from '../../shared/play/OverLevel';
import { PlayFrame, Tool, Value, type PlayLevel } from '../../shared/play/PlayFrame';
import { ToolBubble } from '../../shared/play/ToolBubble';
import { WinDialog, type WinProps } from '../../shared/play/WinDialog';
import { overlayOpen } from '../../shared/ui/overlay';
import { Badges, Stars } from '../../shared/ui/Signs';
import { GeneratingDialog } from '../GeneratingDialog';
import { t, tr } from '../i18n';
import { localToday } from '../state/daily';
import { endless } from '../state/endless';
import { mine } from '../state/mine';
import { controlsTutorial, dpadShown } from '../state/prefs';
import { testing } from '../state/testing';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';
import { bindInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';
import { setDeco } from './paint.js';
import { eggCell, eggs, huntYear } from '../state/eggs';
import { wardrobe } from '../state/outfit';
import { years } from '../state/year';
import { canRate } from '../state/ratings';
import { RateLevel } from './RateLevel';
import { createSession, type Dir, type Steps } from './session';
import { createStuckDetector } from './stuck';
import { stats } from './stats';
import { StatsOverlay } from './StatsOverlay';
import { boardKey, createTipFinder, type Tip } from './tips';
import { CONTROLS, TutorialDialog } from './TutorialDialog';
import { MUCH, type Much } from '../../shared/MuchNew';
import './game.css';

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

/** The levels left in the middle, by id. `rows`: a level that was changed since starts over. */
type Kept = Steps & { rows: string; tips: number; stuck: boolean };
const play = kept('crates');

export function Game(props: { level: GameLevel }) {
  const level = props.level;
  const def = level.def;
  const navigate = useNavigate();
  const session = createSession(def);
  const [stuck, setStuck] = createSignal(false);
  const [tutorial, setTutorial] = createSignal<{ features: string[]; review?: boolean; much?: Much } | null>(null);
  const [win, setWin] = createSignal<Pick<WinProps, 'title' | 'stars' | 'tip' | 'badges' | 'numbers' | 'best' | 'text' | 'next'> | null>(null);
  const [menu, setMenu] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  /** which message is open, at its tool; a move closes it */
  const [note, setNote] = createSignal<'tip' | 'stuck' | 'check' | null>(null);
  const toggleNote = (n: 'tip' | 'stuck' | 'check') => setNote((v) => (v === n ? null : n));
  const [generating, setGenerating] = createSignal(false);
  // Magnets: with pull mode on, the next move pulls the box behind the player (Shift + direction does the same once)
  const hasPull = (session.L.mech as string[]).includes('pull');
  const pulls = () => (hasPull ? pullsHeld(session.L, session.state()) : 0);
  const [pullMode, setPullMode] = createSignal(false);
  const togglePull = () => { if (pulls() > 0 && !session.won()) setPullMode((v) => !v); else setPullMode(false); };
  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement;
  const [tipBtn, setTipBtn] = createSignal<HTMLButtonElement>(), [stuckBtn, setStuckBtn] = createSignal<HTMLButtonElement>();
  let sign: HTMLButtonElement | undefined;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  // The tip's bulb glows on and off, timed by the board's frames: a CSS animation would update the screen at its full
  // rate (up to 120 times a second) while the board idles at 24.
  let bulb = '';
  const pulse = (ms: number) => {
    const v = (0.5 - 0.5 * Math.cos((ms / 2400) * 2 * Math.PI)).toFixed(2);
    if (reducedMotion || v === bulb) return;
    bulb = v;
    tipBtn()?.style.setProperty('--bulb', v);
  };
  let winTimer: ReturnType<typeof setTimeout> | undefined;
  // what this level counts for the achievements: only the game's own levels (campaign, endless, daily, holiday), never
  // one a player built (their own or a shared one)
  const tracker = level.mode === 'mine' || level.mode === 'shared' ? null : createAttemptTracker(session.L);
  const detector = createStuckDetector((v) => {
    if (v) tracker?.stuck();
    if (v && !stuck()) { sfx('stuck'); setNote('stuck'); } else if (!v && note() === 'stuck') setNote(null); // it tells about it once
    setStuck(v);
    renderer?.setStuck(v);
    keep();
  });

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
  const say = (text: string) => { setTipNote(text); setNote('tip'); };

  /** Tip (T): asks for one; while its arrow is there, or while stuck, only the message closes and opens again. */
  async function askTip() {
    if (tutorial() || win() || session.won()) return;
    if (stuck()) { toggleNote('stuck'); return; }
    if (tip() || (tipBusy() && tipNote())) { toggleNote('tip'); return; }
    if (tipsLeft() <= 0) return;
    const req = ++tipRequest, state = session.state();
    setTipBusy(true);
    say(t('tipThinking'));
    const r = await tips.find(def.rows, state);
    if (req !== tipRequest) return; // a move, undo or restart came first
    setTipBusy(false);
    if (r.status !== 'ok') { say(t(r.status === 'stuck' ? 'tipStuck' : 'tipFailed')); return; }
    setTipsTaken((n) => n + 1);
    setTipUsed(true);
    say(t('tipShown'));
    sfx('tip');
    keep();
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
  function lookForEgg() {
    if (!eggLeft || session.state().p !== eggAt) return;
    eggLeft = false;
    renderer!.findEgg();
    sfx('found');
    achievements.push({ notice: { icon: 'sparkles', kicker: t('eggHunt'), title: t('eggFound', { n: eggs.find(hunt!, def.id) }), text: '', href: '/crates' } });
  }

  // own and shared levels and daily challenges stand alone: nothing comes after them; a holiday's levels lead to the next
  const single = level.mode === 'mine' || level.mode === 'shared' || level.mode === 'daily' || level.mode === 'holiday';
  // how others did: on the levels everyone plays
  const others = signInEnabled() && (level.mode === 'campaign' || level.mode === 'daily' || level.mode === 'holiday')
    ? useOthers(() => `/api/crates/levels/${encodeURIComponent(def.id)}/results`, { result: (r) => t('resultsMoves', { n: r.moves ?? 0 }), badges: [t('flawless'), t('optimal')] }) : undefined;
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

  const rowsKey = def.rows.join('\n');
  /** What was played so far, for the next visit; nothing before the first move and after the last. */
  const keep = () => { if (session.won() || !session.moves()) return; play.store(def.id, { ...session.steps(), rows: rowsKey, tips: tipsTaken(), stuck: tracker?.wasStuck() ?? false } satisfies Kept); };

  /** A fresh attempt. `resume`: when the level is opened, one that was left in the middle goes on. */
  function start(resume = false) {
    stopJingle();
    if (session.moves() > 0) sfx('restart');
    clearTimeout(winTimer);
    setWin(null);
    setNote(null);
    cancelTip();
    setTip(null);
    setTipsTaken(0);
    setTipUsed(false);
    session.restart();
    tracker?.start();
    const back = resume ? play.load(def.id, (data) => { const k = data as Kept; return k.rows === rowsKey && session.resume(k) ? k : null; }) : null;
    if (back) { setTipsTaken(Number(back.tips) || 0); setTipUsed(back.tips > 0); tracker?.resume(!!back.stuck); } else play.clear(def.id);
    setPullMode(false);
    setExperimentWon(false);
    if (!experiment) detector.init(session.L, def.rows);
    dress();
    renderer!.load(session.L, session.state());
    if (back && !experiment) detector.check(session.state(), false, false);
    renderer!.setEgg(eggLeft ? eggAt : -1);
    const fresh = ['basic', ...session.L.mech, controlsTutorial()].filter((f) => !save.seen(f)); // the controls last
    // outside the campaign, a level with much the player has not met asks first whether to learn it there (not a level
    // of their own making)
    const tiles = fresh.filter((f) => f !== 'basic' && !CONTROLS.includes(f)).length;
    const much = props.level.mode !== 'campaign' && props.level.mode !== 'mine' && tiles >= MUCH
      ? { what: t('muchWhat', { n: tiles }), leave: () => navigate(`/crates${filterQuery()}`) } : undefined;
    if (fresh.length) setTutorial({ features: fresh, much });
  }

  const dress = () => { const h = holiday(); setDeco(h, wardrobe.worn(), h === 'christmas' && christmasDays(now())); };

  function won() {
    play.clear(def.id);
    setNote(null);
    setTip(null);
    setTipNote(null);
    if (experiment) { setExperimentWon(true); setNote('check'); renderer!.win(1); jingle('win', reducedMotion ? 0 : 0.15); return; }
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
    const made = session.moves(), { par } = def, { stars, flawless, optimal } = result, three = starLimits(par).three, tipped = tipUsed(), clean = stars === 3 && !tipped;
    const text = tipped ? t('win.textTip')
      : optimal ? t('win.textBoth')
      : flawless ? t('win.textFlawless')
      : par > 0 && made <= par && !hadOptimal ? t('win.textOptimal')
      : stars === 3 && !hadBadge ? t('win.textBadge')
      : stars === 3 && !hadOptimal ? t('win.textOptimalHint', { n: par })
      : stars < 3 ? t('win.textStars', { n: three }) : '';
    winTimer = setTimeout(() => setWin({
      title: t(optimal ? 'win.optimal' : flawless ? 'win.flawless' : 'win.' + stars), stars, tip: tipped, text, best: result.isBest && result.hadBest,
      badges: { first: flawless ? t('flawless') : undefined, second: optimal ? t('optimal') : undefined },
      numbers: [{ value: String(made), name: t('winMoves'), good: clean, count: { to: made, text: String } }, { value: String(par), name: t('winBest') }, { value: `≤ ${three}`, name: t('winFor3'), good: clean }],
      next: last() ? undefined : { name: nextLabel, onNext: next },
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
    setNote(null);
    renderer!.show(session.state(), ev, dir);
    for (const s of moveSounds(session.L, before, session.state(), ev, reducedMotion ? 0 : 0.11)) sfx(s.id, s); // 0.11 s per cell, as the renderer moves
    tracker?.move(ev);
    lookForEgg();
    followTip(ev);
    if (session.won()) { won(); return; }
    keep();
    if (!experiment) detector.check(session.state(), parentStuck, false);
  }

  const afterUndo = () => {
    renderer!.show(session.state());
    if (session.moves()) keep(); else play.clear(def.id);
    setNote(null);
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
    renderer = createRenderer(canvas, stage, { crop: true, onFrame: pulse });
    const unbind = bindInput(canvas, {
      front: () => (tutorial() ? 'tutorial' : generating() ? 'generating' : win() ? 'win' : overlayOpen() ? 'dialog' : 'board'),
      move,
      togglePull,
      undo,
      restart: () => start(),
      tip: () => void askTip(),
      closeTutorial,
      player: () => renderer!.player(),
    });
    start(true);
    onCleanup(() => {
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      unbind();
      clearTimeout(winTimer);
      detector.destroy();
      tips.destroy();
      renderer!.destroy();
    });
  });

  /** Room the moves count keeps: digits for twice the 3-star limit, so it does not change width with each move. */
  const movesRoom = '9'.repeat(String(Math.max(10, starLimits(def.par).three * 2)).length);
  const checked = !experiment;
  const head: PlayLevel = {
    ...(level.mode === 'campaign' ? { kind: t('level'), name: String(level.index + 1) }
      : level.mode === 'daily' ? { kind: t('tabDaily'), name: titleDate(level.date, { day: 'numeric', month: 'short' }), full: formatDate(level.date, { day: 'numeric', month: 'long', year: 'numeric' }) }
      : level.mode === 'endless' ? { kind: t('tabEndless'), name: `#${def.n}` } : { name: def.name ?? `#${def.n}` }),
    ...(level.mode === 'shared' ? { by: t('byAuthor', { name: level.author || t('anonymous') }) } : {}),
    ...(checked ? { tier: def.tier, tierName: tr('label.', def.label) } : {}),
  };
  const signName = t(experiment === 'unsolvable' ? 'noSolution' : 'notChecked');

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
  const ownBack = level.mode === 'mine' ? { href: `/crates/editor/${def.id}`, label: 'editorTitle' } // its back link leads to the editor
    : level.mode === 'holiday' && level.past ? { href: '/crates#holidays', label: 'viewHolidays' } : undefined; // an earlier holiday's level: from Challenges, Holidays

  // made once: the message below points to it
  const notChecked = experiment && (
    <button type="button" class="ui-play-note" ref={sign} aria-expanded={note() === 'check'} aria-label={t('notCheckedWhat', { sign: signName })} data-sfx={note() === 'check' ? 'close' : 'open'} onClick={() => toggleNote('check')}>
      <Icon name="flask-conical" class="ui-i" />{signName}<Icon name="help" class="ui-i" />
    </button>
  );

  return (
    <PlayFrame back={backOf(level.mode, ownBack)} level={{ ...head, note: notChecked }}
      values={<Value name={t('moves')} value={String(session.moves())} usual={movesRoom} />}
      bar={<Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={() => start()} />}
      tools={<>
        <Show when={hasPull}>
          <Tool icon="magnet" name={t('pull')} label={t('pullTitle')} keys="P" count={pulls()} kind={pullMode() ? 'magnet' : 'raised'} pressed={pullMode()} disabled={pulls() <= 0 || session.won()} sfx="toggle" onClick={togglePull} />
        </Show>
        <Show when={!stuck()} fallback={<Tool icon="alert" name={t('stuckShort')} keys="T" kind="red" popup="dialog" expanded={note() === 'stuck'} sfx={note() === 'stuck' ? 'close' : 'open'} ref={setStuckBtn} onClick={() => toggleNote('stuck')} />}>
          <Show when={tipsAllowed() > 0}>
            <Tool icon="lightbulb" name={t('tip')} label={`${t('tip')}: ${tipTitle()}`} keys="T" count={tipsLeft() === Infinity ? '∞' : tipsLeft() || undefined} pressed={note() === 'tip'} sfx="none"
              disabled={session.won() || (tipsLeft() <= 0 && !tip() && !tipNote())} ref={(el) => { el.dataset.bulb = ''; setTipBtn(el); }} onClick={() => void askTip()} />
          </Show>
        </Show>
        <Tool icon="undo-2" name={t('undoShort')} label={t('undo')} keys="Z" kind="gold" disabled={!session.canUndo()} sfx="none" onClick={undo} />
      </>}
      pad={dpadShown() ? <ArrowPad onStep={(to) => { if (!overlayOpen() && !generating() && !win()) move(to); }} /> : undefined}
      menuOpen={menu()} onMenu={(on) => { if (on) setNote(null); setMenu(on); }}
      menu={{
        goals: checked ? [{ icon: <Stars n={3} size={18} />, text: t('upTo', { n: starLimits(def.par).three }) }] : [],
        best: save.best(def.id) == null ? null : {
          stars: <><Stars n={save.starsOf(def)} tip={save.assisted(def.id)} size={15} /><Badges size={18} first={save.flawless(def.id) ? t('flawless') : undefined} second={save.optimal(def.id) ? t('optimal') : undefined} /></>,
          text: t('resultsMoves', { n: save.best(def.id)! }),
        },
        others, restart: { onRestart: () => start(), sure: () => session.moves() > 0 && !session.won() }, help: openHelp, edit: canEdit() ? openInEditor : undefined, resume: t('keepPlaying'), onApp: setOver,
      }}>
      <div class="crates-stage" ref={stage}><canvas ref={canvas} /></div>
      <Show when={stats.on}><StatsOverlay /></Show>
      <Show when={note() === 'tip' && tipNote()}>
        <ToolBubble anchor={tipBtn()} kind="tip" icon="lightbulb" onClose={() => setNote(null)}>{tipNote()}</ToolBubble>
      </Show>
      <Show when={note() === 'stuck' && stuck()}>
        <ToolBubble anchor={stuckBtn()} kind="bad" icon="alert" live="assertive" onClose={() => setNote(null)}
          actions={[{ name: t('restart'), icon: 'rotate-ccw', sfx: 'none', onClick: () => start() }, { name: t('stuckUndo'), icon: 'undo-2', kind: 'gold', sfx: 'none', onClick: undoToSafe }]}><strong>{t('stuck')}</strong></ToolBubble>
      </Show>
      <Show when={note() === 'check'}>
        <ToolBubble anchor={sign} kind="help" icon="flask-conical" onClose={() => setNote(null)}>{t(experimentWon() ? 'expSolved' : experiment === 'unsolvable' ? 'expUnsolvable' : 'expUnknown')}</ToolBubble>
      </Show>

      <Show when={win()} keyed>{(w) => (
        <WinDialog {...w} confetti="crate" others={others} level={[head.kind, head.full ?? head.name].filter(Boolean).join(' ')} back={backOf(level.mode, ownBack)} again={() => start()}
          rate={level.mode !== 'mine' && canRate(def.id) ? <RateLevel level={def} /> : undefined} />
      )}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="crates" onClose={() => { setOver(null); dress(); }} />}</Show>
      <Show when={tutorial()} keyed>{(x) => <TutorialDialog features={x.features} review={x.review} much={x.much} onClose={closeTutorial} />}</Show>
      <Show when={generating()}>
        <GeneratingDialog settings={endless.nextFor(def)} onDone={(d) => navigate(`/crates/endless/${d.id}`)} onClose={() => setGenerating(false)} />
      </Show>
    </PlayFrame>
  );
}
