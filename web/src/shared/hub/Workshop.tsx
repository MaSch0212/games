// The Workshop tab: the player's own levels (drafts, and those shared for good) and the levels other players shared.
// A game says what its levels are (WorkshopGame, web/src/<game>/ui/workshop.tsx) and gets the tab's two views.
import { useNavigate } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, type Accessor, type JSX, type Setter } from 'solid-js';
import { Portal } from 'solid-js/web';
import { signedIn, signInEnabled } from '../account';
import { useCameFrom } from '../BackLink';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Choice } from '../ui/Choice';
import { Loading, Skeleton } from '../ui/Loading';
import { Menu, MenuItem } from '../ui/Menu';
import { ask } from '../ui/Question';
import { RangeBar, rangeName } from '../ui/RangeBar';
import { OfflineLine, StateCard } from '../ui/StateCard';
import { TextField } from '../ui/TextField';
import { VirtualGrid } from '../VirtualGrid';
import type { AnyLevel, Hub, HubGame, HubView, View } from './game';
import { ShelfCard } from './ShelfCard';
import { allTiers, filtered, filtering, NO_FILTER, reset, type Order, type OwnResult, type WorkshopFilter } from './workshop-filter';
import { dayOf, inSentence, sameDay, t } from './workshop-strings';
import './workshop.css';

/** What every game's own level has (its state/mine.ts). */
export type OwnLevel = { id: string; name: string; updatedAt: number; publishedAt?: string; check?: { status: string } };
/** What every game's shared level has (its state/shared.ts). */
export type OtherLevel = { id: string; name: string; author: string };

export type WorkshopGame<M extends OwnLevel, S extends OtherLevel> = {
  /** beside the player's own levels, where there is room */
  intro: string;
  /** what to build with, for somebody without a level */
  first: string;
  /** last changed first */
  mine: () => M[];
  /** whether a level is the player's, deleted ones included */
  owns: (id: string) => boolean;
  remove: (l: M) => void;
  /** a new draft made from this level; its id */
  copy: (l: M, name: string) => string;
  /** checks a draft that has no check yet and keeps what was found */
  check: (l: M) => void;
  /** what a check says that found no solution */
  problem: (status: string) => string;
  /** whether a draft can be played though it is not a level yet (`level` gives null) */
  tryOut?: (l: M) => boolean;
  /** the game's question before it is shared */
  share: (l: M, close: () => void) => JSX.Element;
  /** newest first: the last list, while a newer one is on its way */
  shared: () => S[];
  sharedState: () => 'idle' | 'loading' | 'ok' | 'offline';
  refresh: () => void;
  /** the level as the game plays it, or null while it cannot be */
  level: (l: M | S) => AnyLevel | null;
  /** its measure in the game's own unit ("44 moves"); `level` as the game plays it */
  measure: (level: AnyLevel) => string;
  /** as an image, '' where nothing can be drawn */
  picture: (l: M | S) => string;
  pictureFrom?: 'top';
};

const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
const NewLevel = (props: { game: HubGame }) => <Button class="ui-ws-new" kind="gold" icon="plus" href={`${props.game.path}/editor`}>{t('newLevel')}</Button>;

/* ---- my levels ---- */

type Of<M extends OwnLevel, S extends OtherLevel> = { hub: Hub; shop: WorkshopGame<M, S> };

function OwnCard<M extends OwnLevel, S extends OtherLevel>(props: Of<M, S> & { first: M }) {
  const navigate = useNavigate(), cameFrom = useCameFrom();
  const { hub: { game }, shop } = props, id = props.first.id;
  // the card stays while its level changes (a check that finishes under an open menu)
  const own = createMemo<M>((last) => shop.mine().find((l) => l.id === id) ?? last, props.first);
  const level = createMemo(() => shop.level(own()));
  const name = () => own().name || t('untitled');
  const problem = () => { const s = own().check?.status; return s && s !== 'ok' ? shop.problem(s) : null; };
  const line = () => {
    const l = own(), def = level();
    if (l.publishedAt) return [dayOf(l.publishedAt), def && shop.measure(def)].filter(Boolean).join(' · ');
    if (def) return signInEnabled() ? t('canShare', { what: shop.measure(def) }) : shop.measure(def);
    return sameDay(l.updatedAt) ? t('today') : t('changed', { date: dayOf(l.updatedAt) });
  };
  const [button, setButton] = createSignal<HTMLElement>(), [sharing, setSharing] = createSignal(false);
  const [news, setNews] = createSignal<{ text: string; bad?: boolean }>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const tell = (text: string, bad?: boolean) => { clearTimeout(timer); setNews({ text, bad }); timer = setTimeout(() => setNews(undefined), 2500); };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${game.path}/shared/${id}`); tell(t('linked')); } catch { tell(t('linkFailed'), true); }
  };
  const remove = async () => {
    if (await ask({ title: t('deleteTitle', { name: name() }), text: t('deleteText'), yes: t('delete'), no: t('keep'), yesIcon: 'trash-2', noIcon: 'x', danger: true })) shop.remove(own());
  };
  const editor = () => `${game.path}/editor/${id}`;
  return (
    <>
      <ShelfCard name={name()} line={line()} news={news()} picture={shop.picture(own())} from={shop.pictureFrom}
        tier={level() ? game.tier(level()) : undefined} result={level() ? game.result(level()) : null}
        sign={problem() ? { text: problem()!, kind: 'bad' } : { text: t('unchecked'), kind: 'help' }}
        play={{ label: t('play', { name: name() }), href: level() || shop.tryOut?.(own()) ? `${game.path}/mine/${id}` : undefined, state: cameFrom() }}
        menu={{ label: t('more', { name: name() }), open: !!button(), onOpen: setButton }} />
      <Show when={button()}>
        {(anchor) => (
          <Menu anchor={anchor()} label={name()} width={236} onClose={() => setButton(undefined)}>
            <Show when={own().publishedAt} fallback={<>
              <MenuItem icon="pencil" href={editor()}>{t('edit')}</MenuItem>
              <Show when={signInEnabled()}>
                <MenuItem icon="share-2" sfx="open" disabled={!level()} onClick={() => setSharing(true)}>{t('share')}</MenuItem>
                <Show when={!level()}><p class="ui-ws-note">{t(problem() ? 'noteBad' : 'noteUnchecked')}</p></Show>
              </Show>
              <MenuItem icon="trash-2" red sfx="open" onClick={() => void remove()}>{t('delete')}</MenuItem>
            </>}>
              <MenuItem icon="eye" href={editor()}>{t('view')}</MenuItem>
              <MenuItem icon="copy" onClick={() => navigate(`${game.path}/editor/${shop.copy(own(), t('copyOf', { name: name() }))}`)}>{t('copy')}</MenuItem>
              <MenuItem icon="link" onClick={() => void copyLink()}>{t('link')}</MenuItem>
              <p class="ui-ws-note">{t('noteShared')}</p>
            </Show>
          </Menu>
        )}
      </Show>
      {/* the editors' dialog, in the old look: over the page's bar and tabs */}
      <Show when={sharing()}><Portal><div class="ui-ws-share">{shop.share(own(), () => setSharing(false))}</div></Portal></Show>
    </>
  );
}

function Shelf<M extends OwnLevel, S extends OtherLevel>(props: Of<M, S> & { name: string; note: string; levels: M[] }) {
  const ids = createMemo(() => props.levels.map((l) => l.id));
  return (
    <Show when={ids().length}>
      <section class="ui-ws-group" aria-label={props.name}>
        <div class="ui-ws-head"><h2>{props.name} <span>{ids().length}</span></h2><span>{props.note}</span></div>
        <div class="ui-shelf"><For each={ids()}>{(id) => <OwnCard hub={props.hub} shop={props.shop} first={props.levels.find((l) => l.id === id)!} />}</For></div>
      </section>
    </Show>
  );
}

function MyLevels<M extends OwnLevel, S extends OtherLevel>(props: Of<M, S>) {
  const { hub, shop } = props, cameFrom = useCameFrom();
  // levels saved before their check was done (the editor was left too soon) are checked here
  createEffect(() => { for (const l of shop.mine()) if (!l.check && !l.publishedAt) shop.check(l); });
  const drafts = () => shop.mine().filter((l) => !l.publishedAt);
  const shared = () => shop.mine().filter((l) => l.publishedAt).sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));
  return (
    <Show when={shop.mine().length} fallback={<StateCard mood="happy" title={t('first')} text={shop.first} action={{ name: t('newLevel'), icon: 'plus', href: `${hub.game.path}/editor` }} />}>
      <Shelf hub={hub} shop={shop} name={t('drafts')} note={t('onlyYou')} levels={drafts()} />
      <Shelf hub={hub} shop={shop} name={t('shared')} note={t('anyone')} levels={shared()} />
      <Show when={signInEnabled() && !signedIn()}>
        <p class="ui-ws-account"><span>{t('account')}</span><Button href="/settings" state={cameFrom()}>{t('signIn')}</Button></p>
      </Show>
    </Show>
  );
}

const myLevels = <M extends OwnLevel, S extends OtherLevel>(hub: Hub, shop: WorkshopGame<M, S>): View => ({
  aside: () => <Show when={shop.mine().length}><NewLevel game={hub.game} /><Show when={wide()}><p class="ui-ws-intro">{shop.intro}</p></Show></Show>,
  main: () => <MyLevels hub={hub} shop={shop} />,
});

/* ---- other players ---- */

const RESULT_WORDS: Record<Exclude<OwnResult, 'flawless' | 'optimal'>, string> = { all: 'all', unsolved: 'unsolved', solved: 'solved', stars: 'noStars' };
const ORDERS: Order[] = ['new', 'easy', 'hard'];
const STOPS = [1, 2, 3, 4, 5].map((n) => ({ name: t(`tier${n}`), colour: `var(--ui-tier-${n})` }));

const resultName = (game: HubGame, r: OwnResult) =>
  (r === 'flawless' || r === 'optimal' ? t('notYet', { name: inSentence(r === 'flawless' ? game.badges.first : game.badges.second) }) : t(RESULT_WORDS[r]));
const countText = (n: number) => (n === 1 ? t('count1') : t('count', { n }));

type FilterProps = { game: HubGame; filter: Accessor<WorkshopFilter>; set: Setter<WorkshopFilter> };

/** The filter's three parts: in a card beside the list, or in the dialog at the Filter button. Each works at once. */
function Fields(props: FilterProps) {
  const change = (part: Partial<WorkshopFilter>) => props.set((f) => ({ ...f, ...part }));
  const results: OwnResult[] = ['all', 'unsolved', 'solved', 'stars', 'flawless', 'optimal'];
  return (
    <>
      <RangeBar label={t('difficulty')} fromLabel={t('from')} toLabel={t('to')} whole={t('all')} stops={STOPS} value={props.filter().tiers} onChange={(tiers) => change({ tiers })} />
      <div class="ui-ws-field"><b aria-hidden="true">{t('result')}</b>
        <Choice label={t('result')} columns={2} options={results.map((id) => ({ id, name: resultName(props.game, id) }))} value={props.filter().result} onChange={(result) => change({ result })} />
      </div>
      <div class="ui-ws-field"><b aria-hidden="true">{t('sort')}</b>
        <Choice label={t('sort')} columns={3} options={ORDERS.map((id) => ({ id, name: t(id) }))} value={props.filter().order} onChange={(order) => change({ order })} />
      </div>
    </>
  );
}

/** What the filter asks for, in words. */
const inWords = (game: HubGame, f: WorkshopFilter) =>
  [!allTiers(f.tiers) && rangeName(STOPS, f.tiers), f.result !== 'all' && resultName(game, f.result), f.order !== 'new' && t(`${f.order}First`)].filter(Boolean).join(' · ');

function FilterButton(props: FilterProps & { left: number }) {
  const [button, setButton] = createSignal<HTMLElement>();
  return (
    <>
      <Button class={`ui-ws-filter-button ${filtering(props.filter()) ? 'ui-ws-filtering' : ''}`.trim()} icon="funnel" popup="dialog" expanded={!!button()} sfx="open"
        label={filtering(props.filter()) ? `${t('filter')}: ${inWords(props.game, props.filter())}` : undefined} onClick={(e) => setButton(e.currentTarget as HTMLElement)}>{t('filter')}</Button>
      <Show when={button()}>
        {(anchor) => (
          <Menu anchor={anchor()} label={t('filter')} role="dialog" class="ui-ws-dialog" width={366} onClose={() => setButton(undefined)}>
            <Fields {...props} />
            <div class="ui-ws-actions">
              <Button icon="rotate-ccw" onClick={() => props.set(reset)}>{t('reset')}</Button>
              <Button kind="gold" icon="check" sfx="close" onClick={() => setButton(undefined)}>{props.left === 1 ? t('show1') : t('show', { n: props.left })}</Button>
            </div>
          </Menu>
        )}
      </Show>
    </>
  );
}

function otherPlayers<M extends OwnLevel, S extends OtherLevel>(hub: Hub, shop: WorkshopGame<M, S>, filter: Accessor<WorkshopFilter>, set: Setter<WorkshopFilter>): View {
  const { game } = hub;
  onMount(() => shop.refresh());
  const list = createMemo(() => shop.shared().filter((l) => !shop.owns(l.id)));
  const shown = createMemo(() => filtered(list(), filter(), (l) => {
    const def = shop.level(l);
    return { name: l.name || t('untitled'), author: l.author || t('anonymous'), tier: game.tier(def).tier, solved: () => game.done(def), misses: (goal) => game.missing(goal, def) };
  }));
  const OtherCard = (props: { level: S }) => {
    const def = shop.level(props.level), name = props.level.name || t('untitled');
    return <ShelfCard name={name} line={t('by', { name: props.level.author || t('anonymous') })} picture={shop.picture(props.level)} from={shop.pictureFrom} tier={game.tier(def)} result={game.result(def)}
      play={{ label: t('play', { name }), href: `${game.path}/shared/${props.level.id}` }} />;
  };
  const Nobody = () => (
    <Show when={shop.sharedState() === 'offline'} fallback={<StateCard mood="looking" title={t('nobody')} text={t('nobodyText')} action={{ name: t('newLevel'), icon: 'plus', href: `${game.path}/editor` }} />}>
      <StateCard mood="shocked" failed title={t('offline')} text={t('offlineText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: shop.refresh }} />
    </Show>
  );
  return {
    aside: () => (
      <Show when={list().length}>
        <div class="ui-ws-find">
          <TextField label={t('search')} hideLabel icon="search" type="search" placeholder={t('searchFor')} value={filter().text} onInput={(text) => set((f) => ({ ...f, text }))} onEscape={() => set((f) => ({ ...f, text: '' }))} />
          <Show when={!wide()}><FilterButton game={game} filter={filter} set={set} left={shown().length} /></Show>
        </div>
        <Show when={wide()}><Card class="ui-ws-filter" label={t('filter')}><Fields game={game} filter={filter} set={set} /></Card></Show>
      </Show>
    ),
    main: () => (
      <Loading when={!list().length && (shop.sharedState() === 'idle' || shop.sharedState() === 'loading')} label={t('loading')} shapes={<div class="ui-shelf"><For each={[1, 2, 3, 4]}>{() => <Skeleton height={104} />}</For></div>}>
        <Show when={list().length} fallback={<Nobody />}>
          <Show when={shop.sharedState() === 'offline'}><OfflineLine text={t('last')} onRetry={shop.refresh} /></Show>
          <Show when={shown().length}>
            <div class="ui-ws-row">
              <Show when={filtering(filter()) && !wide()} fallback={<span role="status">{countText(shown().length)}</span>}><span class="ui-ws-words">{inWords(game, filter())}</span></Show>
              <Show when={filtering(filter())} fallback={<span>{t('newFirst')}</span>}><Button kind="quiet" class="ui-ws-reset" onClick={() => set(reset)}>{t('reset')}</Button></Show>
            </div>
          </Show>
          <Show when={shown().length} fallback={<StateCard mood="looking" title={t('noFit')} text={t('noFitText')} action={{ name: t('clear'), icon: 'x', kind: 'raised', onClick: () => set(NO_FILTER) }} />}>
            <VirtualGrid class="ui-shelf" items={shown()}>{(l) => <OtherCard level={l} />}</VirtualGrid>
          </Show>
        </Show>
      </Loading>
    ),
  };
}

/** The tab's two views. The search and the filter are kept for the visit: they are the same after a level was played. */
export function workshopViews<M extends OwnLevel, S extends OtherLevel>(shop: WorkshopGame<M, S>): HubView[] {
  const [filter, setFilter] = createSignal(NO_FILTER);
  return [
    { id: 'workshop', name: t('mine'), skip: () => !shop.mine().length, make: (hub) => myLevels(hub, shop) },
    { id: 'others', name: t('others'), make: (hub) => otherPlayers(hub, shop, filter, setFilter) },
  ];
}
