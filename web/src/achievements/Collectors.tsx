// Top collectors: the players with the most achievements over all games. The first three and the player between the two
// beside them stand on the overview; everyone in a dialog, or over a level in the place of the overview.
import { createMemo, For, onMount, Show, type JSX } from 'solid-js';
import { signedIn, signInEnabled, username } from '../shared/account';
import { useCameFrom } from '../shared/BackLink';
import { BackArrow } from '../shared/page/BackButton';
import { Avatar } from '../shared/ui/Avatar';
import { Icon } from '../shared/Icon';
import { place } from '../shared/play/Others';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Dialog } from '../shared/ui/Dialog';
import { useOverlay } from '../shared/ui/overlay';
import { fmt, MedalCounts } from './parts';
import { t } from './strings';
import type { Collector, Collectors } from './sync';

type Line = Collector | 'gap';

/** The first `first` players and the player with the one before and the one after; 'gap' where some are left out. */
export function shownOf(all: Collectors, first = 3): Line[] {
  const at = all.entries.findIndex((e) => e.me);
  const rows = all.entries.filter((_, i) => i < first || (at >= 0 && Math.abs(i - at) <= 1));
  if (at < 0 && all.me) rows.push(all.me); // below the end of the list
  return rows.flatMap((r, i) => (i && r.rank > rows[i - 1].rank + 1 ? ['gap' as const, r] : [r]));
}

function Rows(props: { lines: Line[]; scrolls?: boolean; ref?: (el: HTMLOListElement) => void }) {
  return (
    <ol class="ui-ach-players" aria-label={t('collectorsList')} tabIndex={props.scrolls ? 0 : undefined} ref={props.ref}>
      <For each={props.lines}>{(p) => p === 'gap' ? <li class="ui-ach-gap" aria-hidden="true">· · ·</li> : (
        <li class="ui-ach-player" aria-current={p.me ? 'true' : undefined}>
          <span class="ui-ach-rank"><Show when={p.rank === 1} fallback={fmt(p.rank)}><Icon name="crown" class="ui-i" label="1" /></Show></span>
          <Avatar name={p.username} size={36} />
          <span class="ui-ach-who">
            <span class="ui-ach-name"><span>{p.username}</span><Show when={p.me}><b>({t('you')})</b></Show></span>
            <MedalCounts counts={p.medals} />
          </span>
          <strong title={t('achievements', { n: fmt(p.achievements) })}>{fmt(p.achievements)}<span class="ui-unseen"> {t('achievementsWord')}</span></strong>
        </li>
      )}</For>
    </ol>
  );
}

const yourPlace = (all: Collectors) => (all.me ? t('yourPlace', { place: place(all.me.rank) }) : '');

/** `onAll`: shows everyone; `over`: it lies over a level, so nothing here leads away. */
export function TopCollectors(props: { all: Collectors; onAll: () => void; over?: boolean }) {
  const lines = createMemo(() => shownOf(props.all));
  const cameFrom = useCameFrom();
  const hint = () => (props.all.me || !signInEnabled() ? '' : !signedIn() ? t('joinSignIn') : !username() ? t('joinName') : t('joinEarn'));
  return (
    <Card class="ui-ach-card" label={t('collectors')}>
      <div class="ui-ach-head"><h2>{t('collectors')}</h2><span>{yourPlace(props.all)}</span></div>
      <Show when={props.all.entries.length} fallback={<p class="ui-ach-hint">{t('collectorsNone')}</p>}><Rows lines={lines()} /></Show>
      <Show when={hint()}><p class="ui-ach-hint">{hint()}</p></Show>
      <div class="ui-ach-buttons">
        <Show when={hint() && !username() && !props.over}><Button icon="user-round" href="/settings#account" state={cameFrom()}>{t(signedIn() ? 'chooseName' : 'signIn')}</Button></Show>
        <Show when={props.all.count > lines().filter((l) => l !== 'gap').length}><Button class="ui-ach-all-button" popup="dialog" sfx="open" onClick={() => props.onAll()}>{t('all')}</Button></Show>
      </div>
    </Card>
  );
}

/** Everyone, opened at the player's own row. */
function Everyone(props: { all: Collectors }) {
  let list!: HTMLOListElement;
  const more = () => props.all.count - props.all.entries.length;
  onMount(() => queueMicrotask(() => { // (a dialog is on the page only then)
    const row = list.querySelector<HTMLElement>('[aria-current]'), box = list.closest<HTMLElement>('.ui-dialog-text, .ui-page-over');
    if (!row || !box) return;
    const at = row.getBoundingClientRect(), around = box.getBoundingClientRect();
    const scale = around.width / box.offsetWidth || 1; // the dialog is still growing
    box.scrollTop += (at.top + at.height / 2 - around.top - around.height / 2) / scale;
  }));
  return (
    <>
      <Rows lines={shownOf(props.all, Infinity)} scrolls ref={(el) => { list = el; }} />
      <Show when={more() > 0}><p class="ui-ach-hint">{t('andMore', { n: fmt(more()) })}</p></Show>
    </>
  );
}

const Heading = (props: { all: Collectors }): JSX.Element => <span class="ui-ach-all-title"><span>{t('collectors')}</span><small>{yourPlace(props.all)}</small></span>;

export const AllDialog = (props: { all: Collectors; onClose: () => void }) => (
  <Dialog label={t('collectors')} title={<Heading all={props.all} />} text="start" width={480} class="ui-ach-all" onClose={props.onClose}><Everyone all={props.all} /></Dialog>
);

/** Over a level no second dialog opens: the list stands in the place of the overview; its arrow and Escape lead back. */
export function AllView(props: { all: Collectors; onBack: () => void }) {
  let el!: HTMLDivElement;
  useOverlay({ el: () => el, onClose: () => props.onBack(), focus: 'self' });
  return (
    <div class="ui-ach-view" ref={el} tabIndex={-1} role="group" aria-label={t('collectors')}>
      <div class="ui-ach-view-head"><BackArrow label={t('overview')} onClick={() => props.onBack()} /><h2><Heading all={props.all} /></h2></div>
      <Card><Everyone all={props.all} /></Card>
    </div>
  );
}
