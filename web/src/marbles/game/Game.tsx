// One level of Marbles on screen. A new level is a new instance: everything is set up on mount and released on cleanup.
import { useNavigate } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { achievements } from '../../achievements/store';
import { t as cratesT } from '../../crates/i18n';
import { localToday } from '../../crates/state/daily';
import { wardrobe } from '../../crates/state/outfit';
import { testing } from '../../crates/state/testing';
import { starLimits } from '../../crates/core/engine.js';
import { signInEnabled } from '../../shared/account';
import { jingle, setMusic, sfx, stopJingle } from '../../shared/audio';
import type { BackTo } from '../../shared/back';
import { holiday, now } from '../../shared/holiday';
import { filterQuery } from '../../shared/LevelFilters';
import { playLayout } from '../../shared/layout';
import { calm } from '../../shared/motion';
import { MUCH, type Much } from '../../shared/MuchNew';
import type { LevelPage } from '../../shared/page';
import { colourShapes } from '../../shared/prefs';
import { kept } from '../../shared/play/kept';
import { LostCard } from '../../shared/play/LostCard';
import { useOthers } from '../../shared/play/Others';
import { OverLevel } from '../../shared/play/OverLevel';
import { PlayFrame, Tool, Value } from '../../shared/play/PlayFrame';
import { ToolBubble } from '../../shared/play/ToolBubble';
import { WinDialog, type WinProps } from '../../shared/play/WinDialog';
import { onTop, overlayOpen } from '../../shared/ui/overlay';
import { Badges, Stars } from '../../shared/ui/Signs';
import { tapDone, undone } from '../achievements';
import { tipLimit } from '../core/tips.js';
import type { Tap } from '../core/types';
import { t, tr } from '../i18n';
import type { MarblesLevel } from '../levels';
import { mine } from '../state/mine';
import { load } from '../core/play.js';
import { layoutKey as keyOf } from '../state/server-level';
import { save } from '../state/save';
import { sync } from '../state/sync';
import { clock } from '../../hive/clock';
import { targetSeconds } from '../core/swift.js';
import { Icon } from '../../shared/Icon';
import { HelpDialog } from './HelpDialog';
import { attachInput } from './input';
import { createRenderer, type Renderer } from './renderer';
import type { Heard } from './run';
import { createSession } from './session';
import { CHOSE, heardSound, nearlyFull, REFUSED, tapSounds } from './sounds';
import { createStuckWatch } from './stuck';
import { createTipFinder } from './tips';
import './play.css';

/** The levels left in the middle, by id. `layout`: a level that was changed since starts over. */
type Kept = { taps: Tap[]; undone: boolean; tips: number; layout: string; ms?: number };
const play = kept('marbles');

const LEVELS_BACK = (): BackTo => ({ href: `/marbles${filterQuery()}`, label: t('tabLevels') }); // the filter it was opened with

/**
 * kind and num: the level in the head ("Level" "20", "Daily" "23 Dec"); full: num in full; by: its author or its year.
 * onNext: what "Next level" does (none: no such button). back: where the way back leads (the campaign's levels by
 * default). daily: the date of a daily challenge (a win on that day on this device is on time). builtBy: a level a player
 * built (the Workshop): it counts for no achievement, and nobody's results are shown. onDevice: a level made here
 * (Endless): the server does not know it, so it has no results of others.
 */
export function Game(props: { def: MarblesLevel; kind?: string; num: string; full?: string; by?: string; onNext?: () => void; nextLabel?: string; back?: BackTo; daily?: string; builtBy?: 'me' | 'player'; campaign?: boolean; onDevice?: boolean }) {
  const def = props.def;
  const navigate = useNavigate();
  const session = createSession(def), { B } = session;
  const [win, setWin] = createSignal<Pick<WinProps, 'title' | 'stars' | 'tip' | 'badges' | 'numbers' | 'best' | 'text'> | null>(null);
  const [lost, setLost] = createSignal(false), [stuckHere, setStuckHere] = createSignal(false), [lostFor, setLostFor] = createSignal(0);
  /** The level cannot be won from here; a level won or lost has its own card. */
  const stuck = () => stuckHere() && !session.won() && !session.lost();
  const [menu, setMenu] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  /** which message is open, at its tool; a move closes it */
  const [note, setNote] = createSignal<'tip' | 'stuck' | null>(null);
  const toggleNote = (n: 'tip' | 'stuck') => setNote((v) => (v === n ? null : n));
  const [tipBtn, setTipBtn] = createSignal<HTMLButtonElement>(), [stuckBtn, setStuckBtn] = createSignal<HTMLButtonElement>();
  const others = signInEnabled() && !props.builtBy && !props.onDevice
    ? useOthers(() => `/api/marbles/levels/${encodeURIComponent(def.id)}/results`, { result: (r) => marblesText(r.moves ?? 0), badges: [t('flawless'), t('swift')] }, sync) : undefined;
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement, pim!: HTMLCanvasElement, renderer: Renderer | undefined, input: ReturnType<typeof attachInput> | undefined;
  let winTimer: ReturnType<typeof setTimeout> | undefined, lostTimer: ReturnType<typeof setTimeout> | undefined;
  /** trays filled in what is seen since the belt last rested; which attempt this is, for what waits until the marbles have settled */
  let row = 0, attempt = 0;

  // ---- the help: the basics on the first level, a card for each extra the first time a level has it ----
  const fresh = def.features.filter((f) => !save.seen(f));
  // outside the campaign, a level with much the player has not met asks first whether to learn it there (not a level
  // of their own making)
  const much = !props.campaign && props.builtBy !== 'me' && fresh.length >= MUCH ? { what: t('much.what', { n: fresh.length }), leave: () => navigate('/marbles') } : undefined;
  const [help, setHelp] = createSignal<{ basics: boolean; feats: string[]; review?: boolean; much?: Much } | null>(
    !save.seen('basic') ? { basics: true, feats: def.features, much } : fresh.length ? { basics: false, feats: fresh, much } : null,
  );
  const closeHelp = () => { save.markSeen(['basic', ...def.features]); setHelp(null); };

  // ---- stuck, and tips ----
  const checks = createTipFinder(def), tips = createTipFinder(def);
  const watch = createStuckWatch(B, (s) => checks.find(s, true), (v, back) => {
    const was = stuckHere();
    setLostFor(back);
    setStuckHere(v);
    if (v === was) return;
    if (stuck()) { sfx('stuck'); setNote('stuck'); } else if (note() === 'stuck') setNote(null);
  });
  /** How many taps an undo takes back: to the last position that is not proved lost, else one. */
  const backBy = () => Math.max(1, lostFor());
  const [tip, setTipSignal] = createSignal(-1);
  const [tipBusy, setTipBusy] = createSignal(false), [tipNote, setTipNote] = createSignal<string | null>(null), [tipsTaken, setTipsTaken] = createSignal(0);
  let tipRequest = 0;
  const setTip = (m: Tap) => { setTipSignal(m); renderer?.setTip(m); };
  const noTip = () => { tipRequest++; setTipBusy(false); setTipNote(null); setTip(-1); if (note() === 'tip') setNote(null); };
  const tipsAllowed = () => (testing() ? Infinity : tipLimit(B.boxes.length));
  const tipsLeft = () => Math.max(0, tipsAllowed() - tipsTaken());
  const tipTitle = () => (tipsLeft() === Infinity ? t('tipUnlimited') : tipsLeft() > 1 ? t('tipLeft', { n: tipsLeft() }) : tipsLeft() === 1 ? t('tipLeft1') : t('tipNone'));
  const say = (text: string) => { setTipNote(text); setNote('tip'); };
  /** Tip (T): asks for one; while its ring is there, or while stuck, only the message closes and opens again. */
  async function askTip() {
    if (session.won() || lost() || help()) return;
    if (stuck()) { toggleNote('stuck'); return; }
    if (tip() >= 0 || tipBusy()) { toggleNote('tip'); return; }
    if (tipsLeft() <= 0) return;
    input?.cancel();
    const req = ++tipRequest;
    setTipBusy(true);
    say(t('tipThinking'));
    const r = await tips.find(session.state());
    if (req !== tipRequest) return; // a move, undo or restart came first
    setTipBusy(false);
    if (stuck()) { setTipNote(null); return; } // the watch was first: its message stays
    if (r.status !== 'ok' || r.tap === undefined) { say(t(r.status === 'stuck' ? 'tipStuck' : 'tipFailed')); return; }
    setTipsTaken((n) => n + 1);
    say(t('tipShown'));
    sfx('tip');
    keep();
    setTip(r.tap);
  }

  // ---- what was played so far, for the next visit; nothing before the first tap and after the last ----
  const layoutKey = keyOf(def);
  const keep = () => {
    if (session.taps() && !session.won()) play.store(def.id, { ...session.steps(), tips: tipsTaken(), layout: layoutKey, ms: elapsed() } as Kept);
    else play.clear(def.id);
  };
  const back = play.load(def.id, (data) => { const k = data as Kept; return k.layout === layoutKey && session.resume(k) ? k : null; });
  if (back) setTipsTaken(Number(back.tips) || 0);

  // ---- the clock (the Swift badge): from the first tap to the last, and it stands still while something covers the board ----
  const target = targetSeconds(def);
  let ms = Math.max(0, Number(back?.ms) || 0), since = -1, ticks: ReturnType<typeof setInterval> | undefined;
  const elapsed = () => ms + (since >= 0 ? performance.now() - since : 0);
  const [seconds, setSeconds] = createSignal(Math.floor(ms / 1000)), [away, setAway] = createSignal(false);
  const ticking = () => session.taps() > 0 && !session.won() && !lost() && !session.lost() && !menu() && !help() && !over() && !away();
  createEffect(on(ticking, (run) => {
    if (run === since >= 0) return;
    if (run) { since = performance.now(); ticks = setInterval(() => setSeconds(Math.floor(elapsed() / 1000)), 250); return; }
    ms = elapsed(); since = -1;
    clearInterval(ticks);
    setSeconds(Math.floor(ms / 1000));
    keep(); // the time so far (a closed tab runs no cleanup)
  }));
  const seen = () => setAway(document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', seen);
  onCleanup(() => { document.removeEventListener('visibilitychange', seen); clearInterval(ticks); keep(); });

  // ---- taps ----
  const free = () => !session.won() && !session.lost() && !lost() && !help() && !overlayOpen();
  /** Calls `f` once the marbles have settled, unless there was an undo or a restart by then. */
  const afterwards = (f: () => void) => { const mine = attempt; renderer!.settled(() => { if (mine === attempt) f(); }); };
  function open(b: Tap) {
    const before = session.state(), ev = session.tap(b);
    if (!ev) return;
    const after = session.state();
    noTip();
    setNote(null);
    for (const s of tapSounds(B, before, after, ev)) sfx(s.id, s);
    renderer!.show(after, ev);
    if (!props.builtBy) tapDone({ trays: ev.filled.length, emptied: session.belt() === 0 && load(B, before) > 0, full: load(B, after) === B.room });
    keep();
    if (session.won()) { won(); return; }
    watch.look(session.history());
    if (session.lost()) afterwards(() => { lostTimer = setTimeout(() => { setLost(true); jingle('lose'); }, calm() ? 0 : 450); });
  }
  function undo(n = 1) {
    if (!session.canUndo() || session.won()) return;
    input?.cancel();
    clearTimeout(lostTimer);
    attempt++; row = 0;
    const back = session.undo(n);
    sfx('undo');
    if (!props.builtBy) undone(back);
    setLost(false);
    noTip();
    renderer!.rewind(session.state());
    keep();
    watch.look(session.history());
  }
  function restart() {
    stopJingle();
    if (session.taps()) sfx('restart');
    clearTimeout(winTimer); clearTimeout(lostTimer);
    input?.cancel();
    attempt++; row = 0;
    setWin(null); setLost(false); setNote(null);
    noTip();
    ms = 0; if (since >= 0) since = performance.now();
    setSeconds(0);
    setTipsTaken(0); // a fresh attempt: the tips come back, and a win without one counts in full
    session.restart();
    play.clear(def.id);
    renderer!.rewind(session.state(), true);
    watch.look(session.history());
  }
  /** What the marbles do on their way. */
  function heard(h: Heard) {
    const s = heardSound(h, row);
    if (s) sfx(s.id, s);
    row = h.kind === 'full' ? row + 1 : h.kind === 'rest' ? 0 : row;
  }

  function won() {
    setNote(null);
    const made = session.made(), tipped = tipsTaken() > 0, hadBadge = save.flawless(def.id), three = starLimits(def.par).three, took = Math.floor(elapsed() / 1000);
    const r = save.recordWin(def, made, session.usedUndo(), tipped, !!props.daily && props.daily === localToday(now()), took <= target);
    // Pim's wardrobe is shared by the games: a win on a holiday puts its outfit there, told like an achievement
    const outfit = wardrobe.earn(holiday());
    if (outfit) achievements.push({ notice: { icon: 'shirt', kicker: cratesT('outfitNew'), title: cratesT('outfit.' + outfit), text: cratesT('outfitText'), href: '/settings#pim' } });
    const { stars, flawless, optimal: swift } = r, clean = stars === 3 && !tipped;
    const text = tipped ? t('win.textTip')
      : swift ? t('win.textBoth')
      : flawless ? t('win.textFlawless', { t: clock(target) })
      : clean && !hadBadge ? t('win.textBadge')
      : !clean ? t('win.textStars', { n: three }) : '';
    const card = {
      title: t(swift ? 'win.swift' : flawless ? 'win.flawless' : 'win.' + stars), stars, tip: tipped, text, best: r.isBest && r.hadBest,
      badges: { first: flawless ? t('flawless') : undefined, second: swift ? t('swift') : undefined },
      badgeRules: [{ name: t('flawless'), text: t('flawlessRule') }, { name: t('swift'), text: t('swiftRule') }],
      numbers: [{ value: String(made), name: t('winMade'), good: clean, count: { to: made, text: String } }, { value: `≤ ${three}`, name: t('winFor3'), good: clean }, { value: `${clock(took)} / ${clock(target)}`, name: t('winTime'), good: took <= target }],
    };
    // the last marbles run into their trays first
    afterwards(() => { jingle('win'); renderer!.cheer(); winTimer = setTimeout(() => setWin(card), calm() ? 0 : 700); });
  }

  onMount(() => {
    setMusic('marbles');
    renderer = createRenderer(canvas, stage, { pim, festive: true, hear: heard });
    createEffect(on([holiday, colourShapes], () => renderer?.dress(), { defer: true })); // midnight, or a switch in another tab
    renderer.load(B, session.state());
    input = attachInput(stage, {
      session, renderer: () => renderer!, free, open,
      refuse: (cell) => { sfx(REFUSED.id, REFUSED); renderer!.refuse(cell); },
      chose: () => sfx(CHOSE.id, CHOSE),
      key: (e) => {
        if (help() || (overlayOpen() && !(win() && onTop('.ui-win')))) return true;
        if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return true; }
        if (e.altKey) return true;
        switch (e.key) {
          case 'z': case 'Z': case 'Backspace': e.preventDefault(); undo(lost() ? backBy() : 1); return true;
          case 'r': case 'R': e.preventDefault(); restart(); return true;
          case 't': case 'T': e.preventDefault(); void askTip(); return true;
        }
        return !!win() || lost(); // Enter: the focused button
      },
    });
    if (back) {
      watch.look(session.history());
      if (session.lost()) setLost(true);
    }
    createEffect(() => renderer!.setOver(lost()));
    createEffect(() => renderer!.setMood(session.won() ? 'won' : session.lost() ? 'lost' : stuck() ? 'worried' : nearlyFull(B, session.state()) ? 'full' : 'fine'));
    createEffect(() => { if (help() || menu() || over()) input!.cancel(); });
    onCleanup(() => {
      stopJingle(); // the next level (or the way back) starts without the last one's jingle
      clearTimeout(winTimer); clearTimeout(lostTimer);
      tipRequest++;
      input!.release();
      watch.destroy(); checks.destroy(); tips.destroy();
      renderer!.destroy();
    });
  });

  // a copy in the editor: any level but an own one (its back link leads to the editor), once won
  const canEdit = () => props.builtBy !== 'me' && save.isDone(def);
  const named = () => [props.kind, props.full ?? props.num].filter(Boolean).join(' ');
  function openInEditor() {
    const copy = mine.create(t('copyOf', { name: [props.kind, props.num].filter(Boolean).join(' ') }), def, { status: 'ok', par: def.par, tier: def.tier, label: def.label, features: [...def.features] }, true);
    navigate(`/marbles/editor/${copy.id}`);
  }
  const way = props.back ?? LEVELS_BACK();
  const narrow = () => playLayout().startsWith('phone'); // three numbers in a phone's bar: shorter, the time to beat is in More
  const undoName = () => (backBy() > 1 ? t('undoN', { n: backBy() }) : t('undoMove'));

  return (
    <PlayFrame back={way} level={{ kind: props.kind, name: props.num, full: props.full, by: props.by, tier: def.tier, tierName: tr('label.', def.label) }}
      values={<>
        <Value name={t(narrow() ? 'onBeltShort' : 'onBelt')} value={String(session.belt())} usual="99" sub={`/${def.room * 3}`} alert={nearlyFull(B, session.state())} />
        <Value name={t(narrow() ? 'mostShort' : 'most')} value={String(session.taps() ? session.made() : 0)} usual="99" />
        <Value icon={narrow() ? undefined : <Icon name="clock" class="ui-i" />} label={t('timeOf', { t: clock(seconds()), p: clock(target) })} value={clock(seconds())} usual={seconds() < 600 ? '9:59' : '59:59'} sub={narrow() ? undefined : `/ ${clock(target)}`} />
      </>}
      bar={<Tool icon="rotate-ccw" name={t('restart')} keys="R" sfx="none" onClick={restart} />}
      tools={<>
        <Show when={!stuck()} fallback={<Tool icon="alert" name={t('stuckShort')} keys="T" kind="red" popup="dialog" expanded={note() === 'stuck'} sfx={note() === 'stuck' ? 'close' : 'open'} ref={setStuckBtn} onClick={() => toggleNote('stuck')} />}>
          <Tool icon="lightbulb" name={t('tip')} label={`${t('tip')}: ${tipTitle()}`} keys="T" count={tipsLeft() === Infinity ? '∞' : tipsLeft() || undefined} pressed={note() === 'tip'} ring={tip() >= 0 || note() === 'tip' ? 'gold' : undefined} sfx="none"
            disabled={session.won() || lost() || (tipsLeft() <= 0 && tip() < 0 && !tipNote())} ref={setTipBtn} onClick={() => void askTip()} />
        </Show>
        <Tool icon="undo-2" name={t('undoShort')} label={t('undo')} keys="Z" kind="gold" disabled={!session.canUndo() || session.won()} sfx="none" onClick={() => undo()} />
      </>}
      menuOpen={menu()} onMenu={(on) => { if (on) setNote(null); setMenu(on); }}
      menu={{
        goals: [{ icon: <Stars n={3} size={18} />, text: t('upTo', { n: starLimits(def.par).three }) }, { icon: <Icon name="clock" class="ui-i" />, text: t('swift'), value: t('swiftGoal', { t: clock(target) }) }],
        best: save.best(def.id) == null ? null : {
          stars: <><Stars n={save.starsOf(def)} tip={save.assisted(def.id)} size={15} /><Badges size={18} first={save.flawless(def.id) ? t('flawless') : undefined} second={save.optimal(def.id) ? t('swift') : undefined} /></>,
          text: marblesText(save.best(def.id)!),
        },
        others, restart: { onRestart: restart, sure: () => session.taps() > 0 && !session.won() }, help: () => setHelp({ basics: true, feats: def.features, review: true }),
        edit: canEdit() ? openInEditor : undefined, resume: t('keepPlaying'), onApp: setOver,
      }}>
      <div class="marbles-stage" ref={stage}>
        <canvas ref={canvas} role="img" aria-label={t('board')} />
        <canvas ref={pim} class="marbles-pim" aria-hidden="true" />
        <Show when={lost()}>
          <LostCard title={t('lostTitle')} text={`${t('lostText')}${playLayout() === 'phone-side' ? '' : ` ${t('lostHint')}`}`} undo={() => undo(backBy())} undoName={undoName()} again={restart} />
        </Show>
      </div>
      <Show when={note() === 'tip' && tipNote()}>
        <ToolBubble anchor={tipBtn()} kind="tip" icon="lightbulb" onClose={() => setNote(null)}>{tipNote()}</ToolBubble>
      </Show>
      <Show when={note() === 'stuck' && stuck()}>
        <ToolBubble anchor={stuckBtn()} kind="bad" icon="alert" live="assertive" onClose={() => setNote(null)}
          actions={[{ name: t('restart'), icon: 'rotate-ccw', sfx: 'none', onClick: restart }, { name: t('stuckUndo'), icon: 'undo-2', kind: 'gold', sfx: 'none', onClick: () => undo(backBy()) }]}><strong>{t('stuck')}</strong></ToolBubble>
      </Show>
      <Show when={win()} keyed>{(w) => (
        <WinDialog {...w} confetti="marble" others={others} level={named()} back={way} again={restart} next={props.onNext ? { name: props.nextLabel ?? t('nextLevel'), onNext: props.onNext } : undefined} />
      )}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game="marbles" onClose={() => { setOver(null); renderer?.dress(); }} />}</Show>
      <Show when={help()} keyed>{(h) => <HelpDialog basics={h.basics} feats={h.feats} review={h.review} much={h.much} onClose={closeHelp} />}</Show>
    </PlayFrame>
  );
}

const marblesText = (n: number) => (n === 1 ? t('marbles1') : t('marblesN', { n }));
