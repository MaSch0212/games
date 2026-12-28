// One level of Jewels on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { achievements } from '../../achievements/store';
import { t as cratesT } from '../../crates/i18n';
import { localToday } from '../../crates/state/daily';
import { wardrobe } from '../../crates/state/outfit';
import { signInEnabled } from '../../shared/account';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import { holiday, now } from '../../shared/holiday';
import { filterQuery } from '../../shared/LevelFilters';
import { MUCH, type Much } from '../../shared/MuchNew';
import type { LevelPage } from '../../shared/page';
import { kept } from '../../shared/play/kept';
import { LostCard } from '../../shared/play/LostCard';
import { useOthers } from '../../shared/play/Others';
import { OverLevel } from '../../shared/play/OverLevel';
import { PlayFrame, Tool, Value } from '../../shared/play/PlayFrame';
import { StarMeter } from '../../shared/play/StarMeter';
import { WinDialog, type WinNumber, type WinProps } from '../../shared/play/WinDialog';
import { forgetWon, noteWon } from '../../shared/play/won-level';
import { leftHanded } from '../../shared/prefs';
import { Icon } from '../../shared/Icon';
import { playLayout } from '../../shared/layout';
import { overlayOpen } from '../../shared/ui/overlay';
import { Badges, Stars } from '../../shared/ui/Signs';
import { movable } from '../core/cells.js';
import { finalScore, initialState, isOver, isWon, loadLevel, movesLeft, play, starsFor } from '../core/engine.js';
import { tip } from '../core/solver.js';
import { levelWon, moveDone, undone } from '../achievements';
import { fmt, t, tr } from '../i18n';
import type { JewelLevel, Move } from '../levels';
import { mine } from '../state/mine';
import { save } from '../state/save';
import { sync } from '../state/sync';
import { Board, useBoard } from './Board';
import { featuresOf } from './features';
import { CraftSign, Goals, goalsOf, GoalSign } from './Goals';
import { HelpDialog } from './HelpDialog';
import { attachInput } from './input';
import { createRenderer, reducedMotion } from './renderer.js';
import { moveText, replayed } from './replay';

type State = ReturnType<typeof initialState>;
/** The levels left in the middle, by id. `level`: one that was changed since starts over. */
type Kept = { moves: string[]; level: string; undone: boolean };
const plays = kept('jewels');

/** Where the way back leads: the campaign's levels by default. */
export type Back = { href: string; label: string };
const LEVELS_BACK = (): Back => ({ href: `/jewels${filterQuery()}`, label: t('tabLevels') }); // the filter it was opened with

/**
 * kind and num: the level in the head ("Level" "20", "Daily" "23 Dec"); full: num in full; by: its author or its year.
 * onNext: what "Next level" does (none: no such button). nextHref: the address it leads to (none: the way back's). daily: the date of a daily challenge (a win on that day on this
 * device is on time). builtBy: a level a player built (the Workshop): it counts for no achievement, and nobody's
 * results are shown. onDevice: a level made here (Endless): the server does not know it, so it has no results of others.
 */
export function Game(props: { def: JewelLevel; kind?: string; num: string; full?: string; by?: string; onNext?: () => void; nextHref?: () => string; nextLabel?: string; back?: Back; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean; onDevice?: boolean }) {
  const def = props.def, navigate = useNavigate(), L = loadLevel(def), puzzle = !!def.goals.clear;
  const [state, setState] = createSignal<State>(initialState(L));
  /** The board as it is on screen: the goals and the points follow a move once it has been shown. */
  const [seen, setSeen] = createSignal<State>(state());
  const [history, setHistory] = createSignal<State[]>([]);
  const [usedUndo, setUsedUndo] = createSignal(false);
  const [win, setWin] = createSignal<Pick<WinProps, 'title' | 'stars' | 'badges' | 'badgeRules' | 'numbers' | 'best' | 'text'> | null>(null);
  const [lost, setLost] = createSignal<'moves' | 'fuse' | 'lantern' | 'stuck' | null>(null);
  /** The player has ended the level with moves left. */
  const [finished, setFinished] = createSignal(false);
  /** The goal has just been reached: said for a while. */
  const [reached, setReached] = createSignal(false);
  const [menu, setMenu] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  const others = signInEnabled() && !props.builtBy && !props.onDevice
    ? useOthers(() => `/api/jewels/levels/${encodeURIComponent(def.id)}/results`, { result: (r) => t('pointsN', { n: fmt(r.points ?? 0) }), badges: [t('flawless'), t('gemCutter')] }, sync) : undefined;

  // the help: the basics on the first level, then a card for each thing the first time a level has it
  const feats = featuresOf(def), fresh = feats.filter((f) => !save.seen(f));
  // outside the campaign, a level with much the player has not met asks first whether to learn it there
  const much = !props.campaign && props.builtBy !== 'me' && fresh.length >= MUCH ? { what: t('much.what', { n: fresh.filter((f) => f !== 'specials').length }), leave: () => navigate('/jewels') } : undefined;
  const [help, setHelp] = createSignal<{ basics: boolean; feats: string[]; review?: boolean; much?: Much } | null>(
    // (the special jewels wait for the second level: the first has enough to tell)
    !save.seen('basic') ? { basics: true, feats: fresh.filter((f) => f !== 'specials'), much } : fresh.length ? { basics: false, feats: fresh, much } : null,
  );
  const closeHelp = () => { const h = help()!; if (h.basics) save.markSeen('basic'); for (const f of h.feats) save.markSeen(f); setHelp(null); };

  let canvas!: HTMLCanvasElement, stage!: HTMLDivElement;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  const board = useBoard();
  const left = () => movesLeft(L, state());
  // the level goes on after its goal, until the moves are used up or the player ends it
  const done = () => finished() || isOver(L, state());
  const blocked = () => !!win() || !!lost() || !!help() || done() || overlayOpen();
  // The moves made, counted: what is shown of one may be cut short by the next, an undo or a restart, and then what comes
  // after it (the win or the loss) is for the newer one to show.
  let moveNo = 0, timer = 0, said = 0, countUp = 0;

  // The points on the meter.
  const [shown, setShown] = createSignal(0);
  function showScore(to: number, ms = 0) {
    cancelAnimationFrame(countUp);
    const from = shown(), t0 = performance.now();
    const step = (at: number) => {
      const f = ms && !reducedMotion ? Math.min(1, (at - t0) / ms) : 1;
      setShown(Math.round(from + (to - from) * (1 - (1 - f) ** 3)));
      if (f < 1) countUp = requestAnimationFrame(step);
    };
    step(t0);
  }

  // what was played so far, for the next visit; nothing before the first move and after the last
  const level = JSON.stringify([def.rows, def.frost, def.colors, def.seed, def.goals, def.moves, def.turn]);
  let moves: string[] = [];
  const keep = () => { if (moves.length && !done()) plays.store(def.id, { moves, level, undone: usedUndo() } satisfies Kept); else plays.clear(def.id); if (done() && isWon(L, state())) noteWon(props.nextHref?.() ?? way.href); };

  /** Makes a move: it counts at once, and is shown to its end before the player can make the next (attachInput below). */
  async function move(m: Move) {
    const before = state(), result = play(L, before, m);
    if (!result) {
      if (m.kind === 'swap' && [m.a, m.b].every((i) => movable(before.cells[i]!))) renderer!.refuse(m.a, m.b); else sfx('bump');
      return;
    }
    const no = ++moveNo;
    setHistory([...history(), before]);
    setState(result.state);
    moves = [...moves, moveText(m)];
    if (!props.builtBy) moveDone(result);
    // a win counts from the goal on, with the points so far: the player may leave, or close the app, before the end
    if (isWon(L, result.state)) record(!isWon(L, before));
    keep();
    await renderer!.play(result, m);
    if (no !== moveNo) return; // a newer move, an undo or a restart came first, or the player has left
    const news = isWon(L, result.state) && !isWon(L, seen());
    setSeen(result.state);
    showScore(result.state.score, 250);
    if (isWon(L, result.state)) {
      if (done()) showWin();
      else if (news) { sfx('target'); setReached(true); clearTimeout(said); said = window.setTimeout(() => setReached(false), 4000); }
    } else if (done()) {
      setLost(result.state.fused ? 'fuse' : result.state.escaped ? 'lantern' : left() <= 0 ? 'moves' : 'stuck');
      renderer!.setMood('shock');
      if (result.state.fused) sfx('blast');
      jingle('lose', result.state.fused ? 0.4 : 0);
    }
  }

  function show(st: State) {
    moveNo++;
    clearTimeout(timer);
    setReached(false); setFinished(false);
    setState(st); setSeen(st); setLost(null);
    showScore(st.score);
    renderer!.load(st);
  }
  function undo() {
    const h = history();
    if (!h.length || win() || (done() && isWon(L, state()))) return;
    sfx('undo');
    setHistory(h.slice(0, -1));
    setUsedUndo(true);
    if (!props.builtBy) undone();
    moves = moves.slice(0, -1);
    show(h[h.length - 1]!);
    keep();
  }
  function restart() {
    stopJingle();
    forgetWon();
    if (history().length) sfx('restart');
    moves = [];
    had = saved();
    setHistory([]); setUsedUndo(false); setWin(null);
    show(initialState(L));
    keep();
  }
  const showTip = () => { if (!blocked()) { renderer!.hint(tip(L, state())); } };

  /** What was won here before this game, which goes into the save move by move: the end tells what is new. */
  const saved = () => ({ best: save.best(def.id), flawless: save.flawless(def.id), optimal: save.optimal(def.id) });
  let had = saved();
  /** Puts the win as it stands into the save (which syncs it). `first`: the goal has just been reached. */
  function record(first: boolean) {
    const s = state();
    save.recordWin(def, finalScore(L, s), s.crafted, usedUndo(), !!props.daily && props.daily === localToday(now()));
    if (!first) return;
    if (!props.builtBy) levelWon(movesLeft(L, s));
    // Pim's wardrobe is shared by the games: a win on a holiday puts its outfit there, told like an achievement
    const outfit = wardrobe.earn(holiday());
    if (outfit) achievements.push({ notice: { icon: 'shirt', kicker: cratesT('outfitNew'), title: cratesT('outfit.' + outfit), text: cratesT('outfitText'), href: '/settings#pim' } });
  }
  /** Nothing more to earn in this game: three stars, and each badge is won or out of reach (after an undo). Then it can be ended with moves left. */
  const canFinish = () => !puzzle && !done() && isWon(L, seen()) && starsFor(def, finalScore(L, seen())) === 3 && (usedUndo() || !crafting() || seen().crafted >= def.craft || save.optimal(def.id));
  function finish() {
    if (!canFinish()) return;
    renderer!.finish();
    moveNo++; // (a move still being shown has nothing more to tell)
    setSeen(state());
    setFinished(true);
    keep();
    showWin();
  }
  /** Shows the win, once the last move has been shown. A badge earned on the way stays, also when a move was taken back later. */
  function showWin() {
    const s = state(), score = finalScore(L, s), stars = starsFor(def, score), clean = stars === 3, crafts = crafting(), won = saved();
    const r = { stars, flawless: (clean && !usedUndo()) || (won.flawless && !had.flawless), hadFlawless: had.flawless, optimal: (def.craft > 0 && s.crafted >= def.craft && !usedUndo()) || (won.optimal && !had.optimal), hadOptimal: had.optimal, beyond: def.craft > 0 && s.crafted > def.craft && !usedUndo(), isBest: had.best == null || score > had.best, hadBest: had.best != null };
    const text = r.beyond ? t('win.textBeyond')
      : r.optimal ? t('win.textBoth')
      : r.flawless && (r.hadOptimal || !crafts) ? t('win.textFlawless')
      : crafts && s.crafted >= def.craft && !r.hadOptimal ? t('win.textCraft')
      : clean && !r.flawless && !r.hadFlawless ? t('win.textBadge')
      : clean && crafts && !r.hadOptimal ? t(def.craft === 1 ? 'win.textCraftHint1' : 'win.textCraftHint', { n: def.craft })
      : !clean ? t('win.textStars', { n: fmt(def.stars[2]!) }) : '';
    const numbers: WinNumber[] = [crafts ? { value: `${s.crafted} / ${def.craft}`, name: t('winCraft'), good: s.crafted >= def.craft } : { value: String(s.moves), name: t('moves') }];
    if (!puzzle) numbers.unshift({ value: fmt(score), name: t('winPoints'), good: clean, count: { to: score, text: fmt } }, { value: fmt(def.stars[2]!), name: t('for3'), good: clean });
    const w = {
      title: t(r.optimal ? 'win.gemCutter' : r.flawless ? 'win.flawless' : `win.${r.stars}`), stars: r.stars, best: !puzzle && r.isBest && r.hadBest,
      badges: { first: r.flawless ? t('flawless') : undefined, second: r.optimal ? t('gemCutter') : undefined }, numbers,
      badgeRules: [{ name: t('flawless'), text: t(puzzle ? 'flawlessPuzzleRule' : 'flawlessRule') }, crafts ? { name: t('gemCutter'), text: t('gemCutterRule') } : undefined] satisfies WinProps['badgeRules'],
      text: [s.fused ? t('win.fuse') : s.escaped ? t('win.lantern') : '', text].filter(Boolean).join(' '),
    };
    setReached(false);
    renderer!.setMood('happy');
    jingle('win', 0.1);
    showScore(score);
    timer = window.setTimeout(() => setWin(w), reducedMotion ? 0 : 1400);
  }

  // what was left in the middle goes on
  const back = plays.load(def.id, (data) => { const k = data as Kept, b = k.level === level ? replayed(L, k.moves) : null; return b && { ...k, ...b }; });
  if (back) { moves = back.moves; setState(back.state); setSeen(back.state); setHistory(back.history); setUsedUndo(back.undone); setShown(back.state.score); }

  onMount(() => {
    setMusic('jewels');
    renderer = createRenderer(canvas, stage, L, board.opts);
    renderer.load(state());
    createEffect(on(leftHanded, () => renderer!.dress(), { defer: true }));
    const detach = attachInput(canvas, {
      renderer: () => renderer!, blocked: () => blocked() || renderer!.playing(), size: L, movable: (i) => movable(state().cells[i]!), move: (m) => void move(m),
      key: (e) => {
        if (help() || overlayOpen()) return true;
        if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return true; }
        if (e.altKey || win()) return true;
        switch (e.key) {
          case 'z': case 'Z': case 'Backspace': e.preventDefault(); undo(); return true;
          case 'r': case 'R': e.preventDefault(); restart(); return true;
          case 't': case 'T': if (!puzzle) { e.preventDefault(); showTip(); } return true;
        }
        return !!lost(); // Enter: the card's focused button
      },
    });
    onCleanup(() => {
      moveNo++; // nothing comes after a move still being shown
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      detach();
      clearTimeout(timer);
      clearTimeout(said);
      cancelAnimationFrame(countUp);
      renderer!.destroy();
    });
  });

  const way = props.back ?? LEVELS_BACK();
  const named = () => [props.kind, props.full ?? props.num].filter(Boolean).join(' ');
  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: [props.kind, props.num].filter(Boolean).join(' ') }), def, undefined, true);
    navigate(`/jewels/editor/${copy.id}`);
  }
  const goals = () => goalsOf(L, seen());
  /** The special jewels made so far for the Gem Cutter badge: beside the moves, or with the goals where the level's name needs that room. */
  // (nothing of it before the help has told of special jewels, on the second level)
  const crafting = () => def.craft > 0 && !!save.seen('specials');
  const craft = () => ({ text: `${seen().crafted}/${def.craft}`, says: t('craftLabel', { n: seen().crafted, of: def.craft }), done: seen().crafted >= def.craft });
  const craftBelow = () => ['phone-side', 'tablet'].includes(playLayout());
  return (
    <PlayFrame back={way} level={{ kind: props.kind, name: props.num, full: props.full, by: props.by, tier: def.tier, tierName: tr('label.', def.label) }}
      values={<>
        <Value name={t('moves')} value={String(left())} usual="99" alert={!puzzle && left() <= 3 && !done() && !isWon(L, seen())} />
        <Show when={crafting() && !craftBelow()}><Value icon={<CraftSign done={craft().done} />} value={craft().text} usual="9/9" label={craft().says} onClick={() => setMenu(true)} /></Show>
      </>}
      meter={<div class="jewels-status"><Goals goals={goals()} craft={crafting() && craftBelow() ? craft() : undefined} onOpen={() => setMenu(true)} /><Show when={!puzzle}><StarMeter value={shown()} marks={def.stars.slice(1)} label={t('points')} /></Show></div>}
      bar={<Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={restart} />}
      tools={<>
        <Show when={!puzzle}><Tool icon="lightbulb" name={t('tip')} label={t('tipLabel')} keys="T" sfx="none" disabled={!!win() || done()} onClick={showTip} /></Show>
        <Tool icon="undo-2" name={t('undoShort')} label={t('undo')} keys="Z" kind="gold" disabled={!history().length || !!win() || (done() && isWon(L, state()))} sfx="none" onClick={undo} />
      </>}
      menuOpen={menu()} onMenu={setMenu}
      menu={{
        goals: [...goals().map((g) => ({ icon: <GoalSign sign={g.sign} />, text: g.asks })), ...(puzzle ? [] : [{ icon: <Stars n={3} size={18} />, text: t('goal.stars', { two: fmt(def.stars[1]!), three: fmt(def.stars[2]!) }) }]), { icon: <Icon name="badge-check" class="ui-i" />, text: t(puzzle ? 'goal.flawlessPuzzle' : 'goal.flawless') }, ...(crafting() ? [{ icon: <Icon name="badge-star" class="ui-i" />, text: t(def.craft === 1 ? 'goal.craft1' : 'goal.craft', { n: def.craft }) }] : [])],
        best: save.best(def.id) == null ? null : {
          stars: <><Stars n={save.starsOf(def)} size={15} /><Badges size={18} first={save.flawless(def.id) ? t('flawless') : undefined} second={save.optimal(def.id) ? t('gemCutter') : undefined} /></>,
          text: t('pointsN', { n: fmt(save.best(def.id)!) }),
        },
        others, restart: { onRestart: restart, sure: () => history().length > 0 && !win() }, help: () => setHelp({ basics: true, feats, review: true }), edit: canEdit() ? openInEditor : undefined, resume: t('keepPlaying'), onApp: setOver,
        state: () => ({ level: def, moves, undone: usedUndo(), won: !!win(), lost: lost(), board: state() }),
      }}>
      <Board size={board.size()} label={t('boardLabel')} stage={(el) => { stage = el; }} canvas={(el) => { canvas = el; }}
        over={<>
          <Show when={lost()}>{(why) => <LostCard title={t(`lost.${why()}`)} text={t(`lost.${why()}.text`)} undo={undo} undoName={t('undoMove')} again={restart} />}</Show>
          <Show when={canFinish()} fallback={<Show when={reached()}><div class="ui-play-start" role="status"><Icon name="circle-check" class="ui-i" />{t('goalReached')}</div></Show>}>
            <button type="button" class="ui-btn ui-gold jewels-finish" data-sfx="none" onClick={finish}><span class="ui-btn-text">{t('finish')}</span><small>{t('finishOr')}</small></button>
          </Show>
        </>} />
      <Show when={win()} keyed>{(w) => (
        <WinDialog {...w} confetti="jewel" others={others} level={named()} back={way} again={restart} next={props.onNext ? { name: props.nextLabel ?? t('nextLevel'), onNext: props.onNext } : undefined} />
      )}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="jewels" onClose={() => { setOver(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>{(h) => <HelpDialog basics={h.basics} feats={h.feats} review={h.review} much={h.much} turn={L.turn} puzzle={puzzle} onClose={closeHelp} />}</Show>
    </PlayFrame>
  );
}
