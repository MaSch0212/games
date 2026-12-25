// Chooses a game where a page shows one at a time (Leaderboard, Achievements, Statistics): a button with the open one, and
// all of them in a panel below it, on phones and upright tablets in a drawer. It takes five games as well as fifty.
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { searchGames } from '../games';
import { createI18n } from '../i18n';
import { Icon } from '../Icon';
import { layout, playLayout } from '../layout';
import { arrange, myGames } from '../my-games';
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

/** What is in the panel or the drawer. */
function List(props: Props & { current: string; focusSearch: boolean; onPick: (id: string) => void; onClose: () => void }) {
  let box!: HTMLDivElement, list!: HTMLDivElement;
  const [text, setText] = createSignal('');
  const [height, setHeight] = createSignal<number>();
  const sorted = createMemo(() => arrange(props.games, myGames.lists()));
  const favorites = createMemo(() => searchGames(sorted().favorites, text()));
  const more = createMemo(() => searchGames([...sorted().more, ...sorted().hidden], text()));
  const many = () => props.games.length >= SEARCH_FROM;
  /** the wide panel has room for the entry for everything beside the search */
  const beside = () => many() && props.focusSearch;
  const search = (v: string) => {
    // it keeps its height while the list gets shorter: in a drawer the field would move away under the finger
    if (height() === undefined && list.offsetHeight) setHeight(list.offsetHeight);
    setText(v);
  };
  // far down in a long list: the open one is in sight from the start
  onMount(() => { const el = list.querySelector<HTMLElement>('[aria-current]'); if (el) list.scrollTop = el.offsetTop + (el.offsetHeight - list.clientHeight) / 2; });
  const key = (e: KeyboardEvent) => {
    const all = [...box.querySelectorAll<HTMLElement>('.ui-pick')], at = all.indexOf(document.activeElement as HTMLElement);
    // along the list, whatever the columns: every entry is reached, from the last on to the first. In the field the other keys move the
    // cursor, and down leads to the first one found
    const to = !all.length ? null : at >= 0 ? stepTo(e.key, at, all.length) : e.key === 'ArrowDown' && e.target instanceof HTMLInputElement ? (text().trim() && all.length > 1 ? 1 : 0) : null;
    if (to === null) return;
    e.preventDefault();
    all[to].focus();
  };
  const Entry = (p: { game: PickGame }) => {
    const on = () => p.game.id === props.current;
    const set = (el: HTMLElement) => createEffect(() => { if (on()) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
    return (
      <Button class="ui-pick" kind="quiet" label={p.game.value ? `${p.game.name}, ${p.game.says ?? p.game.value}` : undefined} onClick={() => props.onPick(p.game.id)}
        ref={(el) => { set(el); if (on() && !(many() && props.focusSearch)) el.dataset.autofocus = ''; }}>
        <span class="ui-pick-icon" style={{ color: colour(p.game) }}><Icon name={p.game.icon} class="ui-i" /></span>
        <span class="ui-pick-words"><FitLine text={p.game.name} cut /><Show when={p.game.value}><span class="ui-pick-value">{p.game.value}</span></Show></span>
      </Button>
    );
  };
  const Group = (p: { title: string; games: PickGame[] }) => (
    <Show when={p.games.length}>
      <section class="ui-pick-group">
        {/* one group alone needs no name */}
        <Show when={sorted().favorites.length}><h2>{p.title}</h2></Show>
        <div class="ui-pick-games"><For each={p.games}>{(g) => <Entry game={g} />}</For></div>
      </section>
    </Show>
  );
  return (
    <div class="ui-picker-in" ref={box} onKeyDown={key}>
      {/* a drawer at the edge has no grip to close it by (docs/ui-style.md) */}
      <Show when={many() || !props.focusSearch && playLayout() === 'phone-side'}>
        <div class="ui-picker-head" classList={{ 'ui-picker-head-two': beside() }}>
          <Show when={beside()}><Entry game={props.all} /></Show>
          <Show when={many()} fallback={<strong>{props.label}</strong>}>
            <TextField label={t('find')} hideLabel icon="search" type="search" placeholder={t('find')} value={text()} onInput={search}
              ref={(el) => { if (props.focusSearch) el.dataset.autofocus = ''; }} />
          </Show>
          <Show when={!props.focusSearch && playLayout() === 'phone-side'}><Button shape="round" icon="x" label={t('close')} sfx="close" onClick={() => props.onClose()} /></Show>
        </div>
      </Show>
      <div class="ui-picker-list" ref={list} style={{ height: height() ? `${height()}px` : undefined }}>
        <Show when={!beside()}><Entry game={props.all} /></Show>
        <Group title={t('favorites')} games={favorites()} />
        <Group title={t('more')} games={more()} />
        <Show when={text().trim() && !favorites().length && !more().length}><p class="ui-picker-none" role="status">{t('none')}</p></Show>
      </div>
    </div>
  );
}

/** The list below the button, wide where there is much to choose from. It never gets higher than the room there, or the menu would go beside its button, over the page's title. */
function Panel(props: Props & { anchor: HTMLElement; current: string; onPick: (id: string) => void; onClose: () => void }) {
  const at = props.anchor.getBoundingClientRect();
  if (at.bottom < 0 || at.top > innerHeight) props.anchor.scrollIntoView?.({ block: 'center' }); // opened from further down the page
  const room = () => Math.max(240, innerHeight - props.anchor.getBoundingClientRect().bottom - 56); // the gaps below the button and to the window's edge, and the menu's own edge
  // over a level it keeps to the dialog: its right edge is the button's, its left one stays inside
  const across = () => {
    if (props.games.length < SEARCH_FROM) return FEW;
    const frame = props.anchor.closest('.ui-page-over'), free = frame ? props.anchor.getBoundingClientRect().right - frame.getBoundingClientRect().left - 12 : innerWidth - 24;
    return Math.round(Math.max(FEW, Math.min(MANY, free)));
  };
  const [most, setMost] = createSignal(room()), [width, setWidth] = createSignal(across());
  const measure = () => { setMost(room()); setWidth(across()); };
  addEventListener('resize', measure);
  onCleanup(() => removeEventListener('resize', measure));
  return (
    <Menu anchor={props.anchor} label={props.label} role="dialog" class={`ui-picker-menu ${props.games.length < SEARCH_FROM ? '' : 'ui-picker-wide'}`.trim()} width={width()} onClose={props.onClose}>
      <div class="ui-picker-room" style={{ 'max-height': `${most()}px` }}><List {...props} focusSearch /></div>
    </Menu>
  );
}

export function GamePicker(props: Props) {
  let button!: HTMLElement;
  const [own, setOwn] = createSignal(false);
  const open = () => props.open ?? own();
  const setOpen = (v: boolean) => { setOwn(v); props.onOpen?.(v); };
  const close = () => setOpen(false);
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
          <Drawer label={props.label} class="ui-picker-drawer" opener={button} onClose={close}><List {...props} current={current().id} focusSearch={false} onPick={pick} onClose={close} /></Drawer>
        }>
          <Panel {...props} anchor={button} current={current().id} onPick={pick} onClose={close} />
        </Show>
      </Show>
    </div>
  );
}
