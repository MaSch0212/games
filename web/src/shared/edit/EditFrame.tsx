// The frame of every level editor: the way back, the name and what is known of the level, the tools near the thumb, More
// and Play, round the board and in the place each layout has for them. The same control in the same place in every game;
// a game hands over its tools, its board and what it can do. Only edit-frame.css moves things.
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { signInEnabled } from '../account';
import type { BackTo } from '../back';
import { Icon } from '../Icon';
import { playLayout } from '../layout';
import type { LevelPage } from '../page';
import { BackButton } from '../page/BackButton';
import { OverLevel } from '../play/OverLevel';
import { Tool } from '../play/PlayFrame';
import type { Room } from '../play/room';
import { ToolBubble } from '../play/ToolBubble';
import { leftHanded } from '../prefs';
import { Slot } from '../slot';
import { Button } from '../ui/Button';
import { tighten } from '../ui/FixedValue';
import { dismiss, overlayOpen, useOverlay } from '../ui/overlay';
import type { Editor } from './editor';
import { EditMenu, type EditAction } from './EditMenu';
import { HowTo, type HowCard } from './HowTo';
import { LeaveDialog } from './LeaveDialog';
import { seen } from './once';
import { Problems, type EditResult } from './Problems';
import { editRoom } from './room';
import { ShareDialog } from './ShareDialog';
import { SolutionPlayer, type Solution } from './SolutionPlayer';
import { t } from './strings';
import { ToolGroups, ToolRow, type ToolGroup } from './ToolSheet';
import '../ui/base.css';
import '../ui/button.css';
import '../ui/veil.css';
import './edit-frame.css';

const MOST = 60; // letters of a name

/** What `useEditor` gives that the frame needs: all but the level itself. */
type Editing = Pick<Editor<unknown>, 'shared' | 'name' | 'called' | 'rename' | 'undo' | 'redo' | 'canUndo' | 'canRedo' | 'unsaved' | 'saveable' | 'save' | 'play' | 'copy' | 'share' | 'keepAddress' | 'leaving' | 'answer' | 'mayLeave' | 'quietWhile'>;

export type EditFrameProps = {
  /** its id ("crates"): the tab of Achievements and Leaderboard */
  game: string;
  back: BackTo;
  editor: Editing;
  result: EditResult;

  groups: ToolGroup[];
  tool: string; onTool: (id: string) => void;
  /** the tool that Erase stands for: its button picks it, and once more the tool before */
  eraser: string;
  /** names below the tools' pictures; fill: of many tools, as many beside each other as there is room for */
  named?: boolean | 'fill';
  /** the sheet's title ("All tiles") */
  toolsTitle: string;
  /** what the row's button chooses, where the row is a choice of its own ("Kind of bubble") */
  kind?: string;
  /** what is at hand on a phone at the start: up to six */
  first: string[];

  /** 'try': it can be played, but not won (Crates' Try it); 'no': something is missing */
  play: 'yes' | 'try' | 'no';
  /** `ready`: it can be shared; `picture`: of the level, about 326 by 196; `authorKey`: where the name is kept; `author`: until there is one */
  share: { ready: boolean; picture: () => JSX.Element; authorKey: string; author?: string };
  /** missing: the game has none */
  onGenerate?: () => void;
  /** missing: the game has none; `ready`: there is one to show */
  solution?: { ready: boolean; onOpen: () => void };
  /** while it is shown: in place of the drawing tools */
  player?: Solution | null;
  /** an empty board; Undo brings back what was there */
  onClear: () => void; clearable: boolean;
  /** what else More has, before Clear (Shuffle shots) */
  more?: EditAction[];
  /** a setting of the level (the power meter): in the panel at the side, else in More */
  extra?: JSX.Element;
  /** `key`: remembers that it was seen; `auto`: it opens by itself the first time */
  how: { key: string; cards: HowCard[]; auto?: boolean };

  /** said in a bubble at More until it is closed ("Draw at least 7 cells first") */
  message?: string | null; onMessage?: () => void;
  /** at the upper edge of the board, over it (a `Hint`, the choice of the cells) */
  over?: JSX.Element;
  /** the board lies under everything and can be moved (Hive); `onRoom`: how much is taken at each edge */
  under?: boolean; onRoom?: (room: Room) => void;
  children: JSX.Element;
};

/** A phone's field for the name: at the upper edge, over the keyboard. */
function NameField(props: { name: string; opener: HTMLElement; onName: (n: string) => void; onClose: () => void }) {
  let el!: HTMLDivElement;
  const overlay = { el: () => el, opener: () => props.opener, onClose: () => props.onClose(), modal: true };
  useOverlay(overlay);
  return (
    <>
      <div class="ui-veil" onClick={() => dismiss(overlay)} />
      <div class="ui-edit-naming" ref={el} role="dialog" aria-modal="true" aria-label={t('nameLabel')} tabIndex={-1}>
        <label>
          <input type="text" data-autofocus aria-label={t('nameLabel')} value={props.name} maxLength={MOST} placeholder={t('noName')} autocomplete="off" enterkeyhint="done" onFocus={(e) => e.currentTarget.select()}
            onInput={(e) => props.onName(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); props.onClose(); } }} />
          <span aria-hidden="true">{t('count', { n: props.name.length, max: MOST })}</span>
        </label>
        <Button kind="gold" icon="check" label={t('done')} sfx="close" onClick={() => props.onClose()} />
      </div>
    </>
  );
}

function Name(props: { editor: Editing; phone: boolean }) {
  let button: HTMLButtonElement | undefined;
  const [open, setOpen] = createSignal(false);
  const e = props.editor;
  // on the field itself, not by Solid's delegation: Escape and Enter only end typing here
  const key = (k: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (k.key !== 'Escape' && (k.key !== 'Enter' || k.isComposing)) return;
    k.preventDefault(); k.stopPropagation(); k.currentTarget.blur();
  };
  return (
    <>
      <h1 class="ui-unseen">{e.called()}</h1>
      <Show when={!e.shared()} fallback={<span class="ui-edit-name" aria-hidden="true"><span>{e.name()}</span></span>}>
        <Show when={props.phone} fallback={
          <label class="ui-edit-name"><input type="text" aria-label={t('nameLabel')} value={e.name()} maxLength={MOST} placeholder={t('noName')} autocomplete="off" onInput={(i) => e.rename(i.currentTarget.value)} on:keydown={key} /><Icon name="pencil" class="ui-i" /></label>
        }>
          <button ref={button} type="button" class="ui-edit-name" aria-label={t('rename', { name: e.called() })} aria-haspopup="dialog" data-sfx="open" onClick={() => setOpen(true)}><span>{e.name().trim() || t('noName')}</span><Icon name="pencil" class="ui-i" /></button>
        </Show>
      </Show>
      <Show when={open() && !e.shared()}><Portal><NameField name={e.name()} opener={button!} onName={e.rename} onClose={() => setOpen(false)} /></Portal></Show>
    </>
  );
}

export function EditFrame(props: EditFrameProps) {
  const e = props.editor;
  let frame!: HTMLElement, bar!: HTMLDivElement, moreButton!: HTMLButtonElement, solutionButton: HTMLButtonElement | undefined;
  const [menu, setMenu] = createSignal(false), [problems, setProblems] = createSignal(false), [over, setOver] = createSignal<LevelPage | null>(null);
  const [sharing, setSharing] = createSignal(false), [how, setHow] = createSignal(!e.shared() && props.how.auto !== false && !seen(props.how.key));
  const layout = playLayout;
  const phone = () => layout() === 'phone' || layout() === 'phone-side', side = () => layout() === 'phone-side';
  const draws = () => !e.shared() && !props.player;
  const canShare = () => signInEnabled() && !e.shared();
  e.quietWhile(() => !!props.player);
  createEffect(() => { if (props.result.state !== 'bad') setProblems(false); });
  // the solution is closed: the focus goes back to the button that led to it, which is a new one by now
  createEffect(on(() => !!props.player, (open) => { if (!open) queueMicrotask(() => (e.shared() ? solutionButton : moreButton)?.focus({ preventScroll: true })); }, { defer: true }));

  // ---- Erase: a tool with its own button ----
  let before = props.tool === props.eraser ? props.first[0] : props.tool;
  createEffect(() => { if (props.tool !== props.eraser) before = props.tool; });
  const erasing = () => props.tool === props.eraser;

  // ---- the board: a tap that closes a bubble does nothing else ----
  const guard = (el: HTMLElement) => {
    const press = (ev: PointerEvent) => {
      if (!problems() && !props.message) return;
      if (ev.target instanceof Element && ev.target.closest('.ui-tool-bubble')) return;
      ev.stopPropagation(); ev.preventDefault();
      setProblems(false);
      if (props.message) props.onMessage?.();
    };
    el.addEventListener('pointerdown', press, { capture: true });
    onCleanup(() => el.removeEventListener('pointerdown', press, { capture: true }));
  };
  // Escape closes what is open here, the last thing first, and then leads back like the arrow
  const escape = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented || ev.repeat || overlayOpen()) return;
    ev.preventDefault();
    if (props.message) props.onMessage?.();
    else if (problems()) setProblems(false);
    else if (props.player) props.player.onClose();
    else frame.querySelector<HTMLElement>('.ui-edit-back a')?.click();
  };
  addEventListener('keydown', escape);
  onCleanup(() => removeEventListener('keydown', escape));

  // ---- the buttons, in each layout's order ----
  const solution = () => props.solution && <Tool icon="route" name={t('solution')} disabled={!props.solution.ready} sfx="open" ref={(el) => { solutionButton = el; }} onClick={() => props.solution?.onOpen()} />;
  const Save = () => (
    <span class="ui-edit-save">
      <Show when={phone()} fallback={<Tool icon="save" name={t('save')} label={e.unsaved() ? t('saveDot') : undefined} keys="S" disabled={!e.saveable()} onClick={() => e.save()} />}>
        <Button shape="round" icon="save" label={t(e.unsaved() ? 'saveDot' : e.saveable() ? 'save' : 'saved')} disabled={!e.saveable()} onClick={() => e.save()} />
      </Show>
      <Show when={e.unsaved()}><i class="ui-edit-dot" /></Show>
    </span>
  );
  const BUTTONS: Record<string, () => JSX.Element> = {
    more: () => <Tool icon="menu" name={t('more')} popup="dialog" expanded={menu()} sfx={menu() ? 'close' : 'open'} ref={(el) => { moreButton = el; }} onClick={() => { setProblems(false); props.onMessage?.(); setMenu(!menu()); }} />,
    erase: () => <Tool icon="eraser" name={t('erase')} pressed={erasing()} onClick={() => props.onTool(erasing() ? before : props.eraser)} />,
    undo: () => <Tool icon="undo-2" name={t('undoShort')} label={t('undo')} keys="Z" disabled={!e.canUndo()} onClick={() => e.undo()} />,
    redo: () => <Tool icon="redo-2" name={t('redoShort')} label={t('redo')} keys="Y" disabled={!e.canRedo()} onClick={() => e.redo()} />,
    save: () => <Save />,
    share: () => <Show when={canShare()}><Tool icon="share-2" name={t('share')} popup="dialog" disabled={!props.share.ready} sfx="open" onClick={() => setSharing(true)} /></Show>,
    play: () => <Tool icon={props.play === 'try' ? 'flask-conical' : 'play'} name={t(props.play === 'try' ? 'tryIt' : 'play')} kind="gold" disabled={props.play === 'no'} sfx="open" onClick={() => e.play()} />,
    copy: () => <Tool icon="copy" name={t(phone() ? 'copyShort' : 'copy')} label={phone() ? t('copy') : undefined} sfx="open" onClick={() => e.copy()} />,
    solution: () => <>{solution()}</>,
    build: () => <Tool icon={e.shared() ? 'x' : 'pencil'} name={t(e.shared() ? 'close' : 'backToEdit')} sfx="close" onClick={() => props.player?.onClose()} />,
  };
  const order = createMemo(() => {
    if (props.player) return phone() ? [] : ['build', 'play'];
    if (e.shared()) return side() ? ['more', 'solution', 'copy', 'play'] : phone() ? ['more', 'copy', 'solution', 'play'] : ['copy', 'solution', 'more', 'play'];
    if (phone()) return ['more', 'erase', 'undo', 'redo', 'play'];
    return ['erase', 'undo', 'redo', 'save', ...(layout() === 'desktop' ? ['share'] : []), 'more', 'play'];
  });
  const actions = (): EditAction[] => e.shared() ? [{ icon: 'help', name: t('howTo'), sfx: 'open', onClick: () => setHow(true) }] : [
    ...(canShare() && layout() !== 'desktop' ? [{ icon: 'share-2', name: t('share'), disabled: !props.share.ready, sfx: 'open', onClick: () => setSharing(true) }] : []),
    ...(props.onGenerate ? [{ icon: 'wand-sparkles', name: t('generate'), sfx: 'open', onClick: () => props.onGenerate!() }] : []),
    ...(props.solution ? [{ icon: 'route', name: t('solution'), disabled: !props.solution.ready, sfx: 'open', onClick: () => props.solution!.onOpen() }] : []),
    ...(props.more ?? []),
    { icon: 'trash-2', name: t('clear'), disabled: !props.clearable, onClick: () => props.onClear() },
    { icon: 'help', name: t('howTo'), sfx: 'open', onClick: () => setHow(true) },
  ];
  const beside = () => layout() === 'tablet-side' || layout() === 'desktop'; // the panel stands at the side

  // ---- a narrow window: the bar gets tighter until the name has its room ----
  const fit = () => {
    delete frame.dataset.tight;
    if (phone()) return;
    // the last button against the bar's inner edge: scrollWidth would let it run into the padding
    const inside = () => (bar.lastElementChild?.getBoundingClientRect().right ?? 0) <= bar.getBoundingClientRect().right - (parseFloat(getComputedStyle(bar).paddingRight) || 0) + 1;
    frame.dataset.tight = `${tighten((level) => { frame.dataset.tight = `${level}`; return inside(); })}`; // the last level is returned untried
  };
  const measure = () => {
    if (!frame.isConnected) return;
    fit();
    if (!props.onRoom) return;
    const left = leftHanded(), l = layout();
    const at: [keyof Room, string][] = l === 'phone' ? [['top', '.ui-edit-back, .ui-edit-head, .ui-edit-save'], ['bottom', '.ui-edit-row, .ui-edit-foot, .ui-solution']]
      : l === 'phone-side' ? [[left ? 'right' : 'left', '.ui-edit-head, .ui-edit-save'], [left ? 'left' : 'right', '.ui-edit-row, .ui-edit-foot, .ui-solution-steps'], ['bottom', '.ui-solution-line']]
        : [['top', '.ui-edit-bar'], ['bottom', '.ui-solution'], [l === 'tablet' ? 'bottom' : left && l === 'tablet-side' ? 'left' : 'right', '.ui-edit-panel']];
    props.onRoom(editRoom(at.flatMap(([edge, which]) => [...frame.querySelectorAll(which)].map((el) => [edge, el.getBoundingClientRect()] as [keyof Room, DOMRect])), { width: innerWidth, height: innerHeight }));
  };
  onMount(() => {
    createEffect(() => { layout(); leftHanded(); order(); draws(); props.result.state; requestAnimationFrame(measure); });
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(measure);
    for (const el of [frame, bar, ...frame.querySelectorAll('.ui-edit-foot, .ui-edit-head')]) ro.observe(el);
    onCleanup(() => ro.disconnect());
  });

  return (
    <main class="ui-edit" ref={frame} data-hand={leftHanded() ? 'left' : 'right'} data-under={props.under ? '' : undefined} data-shared={e.shared() ? '' : undefined}>
      <div class="ui-edit-bar" ref={bar}>
        <div class="ui-edit-back"><BackButton {...props.back} /></div>
        <div class="ui-edit-head"><Name editor={e} phone={phone()} /><Problems result={props.result} shared={e.shared()} open={problems()} onOpen={setProblems} /></div>
        <Show when={phone() && draws()}><Save /></Show>
        <Show when={order().length}><div class="ui-edit-foot"><For each={order()}>{(name) => BUTTONS[name]()}</For></div></Show>
      </div>
      <div class="ui-edit-board" ref={guard}>{props.children}</div>
      <Slot class="ui-edit-over">{props.over}</Slot>
      <Show when={draws()}>
        <Show when={phone()} fallback={
          <aside class="ui-edit-panel" aria-label={t('tools')}>
            <div class="ui-edit-panel-in">
              <ToolGroups groups={props.groups} tool={props.tool} onTool={props.onTool} named={props.named} />
              <Show when={beside()}><Slot class="ui-edit-panel-extra">{props.extra}</Slot></Show>
            </div>
          </aside>
        }>
          <ToolRow groups={props.groups} tool={props.tool} onTool={props.onTool} named={props.named} title={props.toolsTitle} kind={props.kind} first={props.first} />
        </Show>
      </Show>
      <Show when={props.player}>{(p) => <SolutionPlayer {...p()} viewing={e.shared()} />}</Show>

      <Show when={menu()}><EditMenu anchor={moreButton} back={props.back} name={e.called()} note={e.unsaved() ? t('unsaved') : undefined} actions={actions()} extra={beside() || e.shared() ? undefined : props.extra} onApp={setOver} onClose={() => setMenu(false)} /></Show>
      <Show when={props.message}>{(m) => <ToolBubble anchor={moreButton} beside={side()} icon="info" onClose={() => props.onMessage?.()}>{m()}</ToolBubble>}</Show>
      <Show when={over()}>{(p) => <OverLevel page={p()} game={props.game} sure={e.mayLeave} onClose={() => setOver(null)} />}</Show>
      <Show when={how()}><HowTo cards={props.how.cards} seen={props.how.key} onClose={() => setHow(false)} /></Show>
      <Show when={sharing()}>
        <ShareDialog name={e.name()} onName={e.rename} picture={props.share.picture} authorKey={props.share.authorKey} author={props.share.author} onShare={e.share} address={e.keepAddress} onClose={() => setSharing(false)} />
      </Show>
      <Show when={e.leaving()}><LeaveDialog name={e.name()} onAnswer={e.answer} /></Show>
    </main>
  );
}
