// Chooses a game where a page shows one at a time (Leaderboard, Achievements, Statistics): a button with the open one, and
// all of them in a panel below it, on phones and upright tablets in a drawer. It takes five games as well as fifty.
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { searchGames } from '../games';
import { createI18n } from '../i18n';
import { Icon } from '../Icon';
import { layout, playLayout } from '../layout';
import { arrange, myGames } from '../my-games';
import { touchScreen } from '../prefs';
import { Button } from './Button';
import { stepTo } from './Choice';
import { Drawer } from './Drawer';
import { FitLine } from './FixedValue';
import { Menu } from './Menu';
import { TextField } from './TextField';
import './game-picker.css';

const { t } = createI18n({
  en: { find: 'Find a game', none: 'No game with this name', favorites: 'Favorites', more: 'More games', close: 'Close' },
  de: { find: 'Spiel suchen', none: 'Kein Spiel mit diesem Namen', favorites: 'Favoriten', more: 'Weitere Spiele', close: 'Schließen' },
});

export type PickGame = { id: string; name: string; icon: string; value?: string; /** the value in words */ says?: string };
type Props = {
  /** what is chosen here, for screen readers ("Choose a game") */
  label: string;
  /** the entry for everything ("Overall") */
  all: PickGame;
  games: PickGame[]; value: string; onChange: (id: string) => void;
  /** only where something else opens it too (Statistics) */
  open?: boolean; onOpen?: (open: boolean) => void;
};

const SEARCH_FROM = 9; // games: fewer are seen at a glance
const FEW = 380, MANY = 720; // px: the panel's width without and with the search
const colour = (g: PickGame) => `var(--ui-game-${g.id}, var(--ui-accent-text))`;

type Inside = Props & { current: string; text: string; onText: (text: string) => void; onPick: (id: string) => void; onClose: () => void };

/** What is in the panel (`wide`) or the drawer. */
function List(props: Inside & { wide?: boolean }) {
  let box!: HTMLDivElement, list!: HTMLDivElement;
  const [height, setHeight] = createSignal<number>();
  const sorted = createMemo(() => arrange(props.games, myGames.lists()));
  const favorites = createMemo(() => searchGames(sorted().favorites, props.text));
  const more = createMemo(() => searchGames([...sorted().more, ...sorted().hidden], props.text));
  const byId = createMemo(() => new Map(props.games.map((g) => [g.id, g])));
  const many = () => props.games.length >= SEARCH_FROM;
  // with a keyboard typing finds a game at once; one on the screen would cover the list
  const typeAtOnce = () => !!props.wide && !touchScreen() && many();
  /** a drawer at the edge has no grip to close it by (docs/ui-style.md) */
  const cross = () => !props.wide && playLayout() === 'phone-side';
  const search = (v: string) => {
    // it keeps its height while the list gets shorter: in a drawer the field would move away under the finger
    if (!v) setHeight(undefined);
    else if (!props.text && list.offsetHeight) setHeight(list.offsetHeight);
    props.onText(v);
  };
  const letGo = () => setHeight(undefined); // measured for another window
  createEffect(on([layout, playLayout], letGo, { defer: true }));
  addEventListener('resize', letGo);
  onCleanup(() => removeEventListener('resize', letGo));
  // far down in a long list: the open one is in sight from the start
  // (once the panel has its height, which it takes in a microtask too)
  onMount(() => queueMicrotask(() => { const el = list.querySelector<HTMLElement>('[aria-current]'); if (el) list.scrollTop = el.offsetTop + (el.offsetHeight - list.clientHeight) / 2; }));
  const key = (e: KeyboardEvent) => {
    const all = [...box.querySelectorAll<HTMLElement>('.ui-pick')], at = all.indexOf(document.activeElement as HTMLElement);
    // along the list, whatever the columns: every entry is reached, from the last on to the first. In the field the other keys move the
    // cursor, and down leads to the first one found
    const to = !all.length ? null : at >= 0 ? stepTo(e.key, at, all.length) : e.key === 'ArrowDown' && e.target instanceof HTMLInputElement ? (props.text.trim() && all.length > 1 ? 1 : 0) : null;
    if (to === null) return;
    e.preventDefault();
    all[to].focus();
  };
  const Entry = (p: { game?: PickGame }) => {
    const game = createMemo<PickGame>((was) => p.game ?? was!); // one just taken from the list is still drawn for a moment
    const chosen = () => game().id === props.current;
    const set = (el: HTMLElement) => createEffect(() => { if (chosen()) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
    return (
      <Button class="ui-pick" kind="quiet" label={game().value ? `${game().name}, ${game().says ?? game().value}` : undefined} onClick={() => props.onPick(game().id)}
        ref={(el) => { set(el); if (chosen() && !typeAtOnce()) el.dataset.autofocus = ''; }}>
        <span class="ui-pick-icon" style={{ color: colour(game()) }}><Icon name={game().icon} class="ui-i" /></span>
        <span class="ui-pick-words"><FitLine text={game().name} cut /><Show when={game().value}><span class="ui-pick-value">{game().value}</span></Show></span>
      </Button>
    );
  };
  // by id: a page hands over new objects whenever a value changes, and an entry with the focus must stay the same button
  const Group = (p: { title: string; games: PickGame[] }) => (
    <Show when={p.games.length}>
      <section class="ui-pick-group">
        {/* one group alone needs no name */}
        <Show when={sorted().favorites.length}><h2>{p.title}</h2></Show>
        <div class="ui-pick-games"><For each={p.games.map((g) => g.id)}>{(id) => <Entry game={byId().get(id)} />}</For></div>
      </section>
    </Show>
  );
  return (
    <div class="ui-picker-in" ref={box} onKeyDown={key}>
      <Show when={props.wide || many() || cross()}>
        <div class="ui-picker-head" classList={{ 'ui-picker-head-two': props.wide }}>
          {/* here however many games there are: when more come it stays the same button */}
          <Show when={props.wide}><Entry game={props.all} /></Show>
          <Show when={many()} fallback={<Show when={cross()}><strong>{props.label}</strong></Show>}>
            <TextField label={t('find')} hideLabel icon="search" type="search" placeholder={t('find')} value={props.text} onInput={search}
              ref={(el) => { if (typeAtOnce()) el.dataset.autofocus = ''; }} />
          </Show>
          <Show when={cross()}><Button shape="round" icon="x" label={t('close')} sfx="close" onClick={() => props.onClose()} /></Show>
        </div>
      </Show>
      <div class="ui-picker-list" ref={list} style={{ height: height() ? `${height()}px` : undefined }}>
        <Show when={!props.wide}><Entry game={props.all} /></Show>
        <Group title={t('favorites')} games={favorites()} />
        <Group title={t('more')} games={more()} />
        {/* always there: a status is read out when its text changes, not when it appears */}
        <p class="ui-picker-none" role="status">{props.text.trim() && !favorites().length && !more().length ? t('none') : ''}</p>
      </div>
    </div>
  );
}

/** The list below the button, wide where there is much to choose from. It never gets higher than the room there, or the menu would go beside its button, over the page's title. */
function Panel(props: Inside & { anchor: HTMLElement }) {
  const many = () => props.games.length >= SEARCH_FROM;
  const frame = () => props.anchor.closest('.ui-page-over')?.getBoundingClientRect(); // over a level it keeps inside the dialog
  const [measured, setMeasured] = createSignal(0);
  const room = createMemo(() => { measured(); return Math.max(240, innerHeight - props.anchor.getBoundingClientRect().bottom - 56); }); // the gaps below the button and to the window's edge, and the menu's own edge
  const width = createMemo(() => { measured(); return many() ? Math.round(Math.max(FEW, Math.min(MANY, (frame()?.width ?? innerWidth) - 24))) : FEW; });
  /** The wide one begins where its button does, further left only as far as the dialog or the window (without its scrollbar) needs. */
  const start = (button: DOMRect, w: number) => {
    if (!many()) return button.right - w;
    const f = frame(), left = f?.left ?? 0, right = f?.right ?? (document.documentElement.clientWidth || innerWidth);
    return Math.max(left + 12, Math.min(button.left, right - 12 - w));
  };
  const measure = () => setMeasured((n) => n + 1);
  addEventListener('resize', measure);
  // a turned device: the button has its new place once that is drawn. So has one that was out of sight, when the picker was opened from further down
  let open = true;
  onCleanup(() => { open = false; removeEventListener('resize', measure); });
  const toButton = () => { const at = props.anchor.getBoundingClientRect(); if (at.bottom < 0 || at.top > innerHeight) props.anchor.scrollIntoView?.({ block: 'center' }); };
  onMount(() => queueMicrotask(() => { if (open) toButton(); }));
  createEffect(() => { layout(); playLayout(); queueMicrotask(() => { if (open) measure(); }); });
  return (
    <Menu anchor={props.anchor} label={props.label} role="dialog" class={`ui-picker-menu ${many() ? 'ui-picker-wide' : ''}`.trim()} width={width()} start={start} onClose={props.onClose}>
      <div class="ui-picker-room" style={{ 'max-height': `${room()}px` }}><List {...props} wide /></div>
    </Menu>
  );
}

export function GamePicker(props: Props) {
  let button!: HTMLElement;
  const [own, setOwn] = createSignal(false);
  const open = () => props.open ?? own();
  const setOpen = (v: boolean) => { setOwn(v); props.onOpen?.(v); };
  const close = () => setOpen(false);
  // here, as a device that is turned gets a drawer in place of the panel, or the other way round
  const [text, setText] = createSignal('');
  createEffect(() => { if (!open()) setText(''); });
  // an address may name a game that does not exist
  const current = () => props.games.find((g) => g.id === props.value) ?? props.all;
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const pick = (id: string) => {
    close(); // first: the focus is back before the page changes
    if (id === props.value) return;
    props.onChange(id);
    (button.closest('.ui-page-over') ?? window).scrollTo(0, 0);
  };
  return (
    <div class="ui-picker" role="group" aria-label={props.label}>
      <Button class="ui-picker-button" ref={(el) => { button = el; }} popup="dialog" expanded={open()} sfx={open() ? 'close' : 'open'} onClick={() => setOpen(!open())}>
        <span class="ui-picker-icon" style={{ color: colour(current()) }}><Icon name={current().icon} class="ui-i" /></span>
        <FitLine text={current().name} cut />
        <Icon name="chevron-down" class="ui-i ui-picker-more" />
      </Button>
      <Show when={open()}>
        <Show when={wide()} fallback={
          <Drawer label={props.label} class="ui-picker-drawer" opener={button} onClose={close}><List {...props} current={current().id} text={text()} onText={setText} onPick={pick} onClose={close} /></Drawer>
        }>
          <Panel {...props} anchor={button} current={current().id} text={text()} onText={setText} onPick={pick} onClose={close} />
        </Show>
      </Show>
    </div>
  );
}
