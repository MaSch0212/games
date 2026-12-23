// The first card of a board: where the player stands and how far it is to the next one, or in its place what is
// missing to be on it: signing in, a username (chosen right here), or a level solved.
import { createSignal, For, Match, Show, Switch, type JSX } from 'solid-js';
import { profile, providers, signedIn, signInEnabled, signInHref, username, type Provider } from '../shared/account';
import { providerName, t as account } from '../shared/account-ui';
import { Icon, ICONS } from '../shared/Icon';
import { Slot } from '../shared/slot';
import { place } from '../shared/play/Others';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Skeleton } from '../shared/ui/Loading';
import { Menu } from '../shared/ui/Menu';
import { Pim } from '../shared/ui/Pim';
import { ask } from '../shared/ui/Question';
import { UsernameField } from '../shared/UsernameField';
import { fmt, fmtTime, scored, timed, type Board, type Entry } from './boards';
import { t } from './strings';

/** Not on any board yet, as far as the account goes: signed out, or without a username. */
export const nameless = () => signInEnabled() && (!signedIn() || (profile() !== null && !username()));

/** How far it is to the next player; without that (the first, an older server) a word that fits. */
function ahead(b: Board, me: Entry): string {
  if (me.rank === 1) return t('first');
  const next = me.next;
  if (!next) return t(scored(b) ? 'climbMode' : 'climb');
  if (timed(b)) return t('toNextTime', { n: fmtTime(Math.ceil(next.behind / 1000) * 1000), name: next.username });
  return t(next.behind === 1 ? 'toNextOne' : 'toNext', { n: fmt(next.behind), name: next.username });
}

const Place = (props: { b: Board; me: Entry }) => (
  <Card lit class="board-mine">
    <span class="board-mine-rank" data-long={Math.min(4, String(props.me.rank).length)} aria-hidden="true">{props.me.rank}.</span>
    <div><h2>{t('youAre', { n: place(props.me.rank), rank: props.me.rank })}</h2><p>{ahead(props.b, props.me)}</p></div>
  </Card>
);

function Join(props: { text: string; naming?: boolean; onClose?: () => void; children?: JSX.Element }) {
  return (
    <Card lit class="board-join">
      <Pim mood="happy" size={88} motion="bob" />
      <div class="board-join-text" classList={{ 'board-join-naming': props.naming }}><h2>{t('want')}</h2><p>{props.text}</p></div>
      <Show when={props.naming}><Button class="board-join-close" shape="round" kind="quiet" icon="x" label={t('closeName')} sfx="close" onClick={() => props.onClose?.()} /></Show>
      <Slot tag="div" class="board-join-do">{props.children}</Slot>
    </Card>
  );
}

/** Plain links: signing in leaves the app for the provider's page and comes back here. `run`: over something that is lost by it, which is asked first. */
function SignIn(props: { run?: boolean }) {
  const [menu, setMenu] = createSignal<HTMLElement | null>(null);
  const go = async (e: MouseEvent) => {
    if (!props.run) return;
    e.preventDefault();
    const href = (e.currentTarget as HTMLAnchorElement).href;
    setMenu(null);
    if (await ask({ title: t('leaveRun'), text: t('leaveRunText'), yes: t('signIn'), no: t('leaveRunNo') })) location.assign(href);
  };
  const Link = (p: { provider: Provider; class: string; icon: string; name: string; role?: 'menuitem' }) => (
    <a class={`ui-btn ui-pill ${p.class}`} href={signInHref(p.provider)} rel="nofollow external" role={p.role} aria-label={account('continueWith', { p: providerName(p.provider) })} onClick={(e) => void go(e)}>
      <svg class="ui-i" aria-hidden="true"><use href={`${ICONS}#${p.icon}`} /></svg><span class="ui-btn-text">{p.name}</span>
    </a>
  );
  return (
    <Show when={providers().length > 1} fallback={<Link provider={providers()[0]} class="ui-gold" icon="user-round" name={t('signIn')} />}>
      <Button kind="gold" icon="user-round" popup="menu" expanded={!!menu()} sfx={menu() ? 'close' : 'open'} onClick={(e) => { const b = e.currentTarget as HTMLElement; setMenu(menu() ? null : b); }}>{t('signIn')}</Button>
      <Show when={menu()}>{(anchor) => (
        <Menu anchor={anchor()} label={t('signIn')} width={250} onClose={() => setMenu(null)}>
          <For each={providers()}>{(p) => <Link provider={p} class="ui-raised ui-menu-item" icon={`logo-${p}`} name={providerName(p)} role="menuitem" />}</For>
        </Menu>
      )}</Show>
    </Show>
  );
}

/** `busy`: the boards are asked for again (the player has just chosen a name). `mode`: the board's name when it is a mode's of its own. `run`: see SignIn. */
export function MyPlace(props: { b: Board; busy: boolean; mode?: string; run?: boolean }) {
  let el!: HTMLDivElement;
  const [naming, setNaming] = createSignal(false);
  const close = () => { setNaming(false); el.querySelector<HTMLElement>('.board-join-do button')?.focus(); };
  return (
    <div class="board-own" ref={el} tabIndex={-1}>
      <Switch>
        <Match when={props.b.me}>{(me) => <Place b={props.b} me={me()} />}</Match>
        <Match when={!signInEnabled()}>{null}</Match>
        <Match when={!signedIn()}><Join text={t('wantSignIn')}><SignIn run={props.run} /></Join></Match>
        <Match when={nameless()}>
          <Join text={t(naming() ? 'wantHidden' : 'wantName')} naming={naming()} onClose={close}>
            <Show when={naming()} fallback={<Button kind="gold" icon="pencil" sfx="open" onClick={() => setNaming(true)}>{t('chooseName')}</Button>}>
              {/* the card goes with the name saved: the focus stays where it was */}
              <UsernameField onSaved={() => { setNaming(false); el.focus(); }} onClose={close} />
            </Show>
          </Join>
        </Match>
        <Match when={props.busy}><Skeleton height={102} /></Match>
        <Match when={username() && props.b.entries.length}><Join text={props.mode ? t('wantPlay', { mode: props.mode }) : t('wantSolve')} /></Match>
      </Switch>
    </div>
  );
}

/** How the points of a board come about: folded away, a tap opens it. */
export function How(props: { text: string }) {
  const [open, setOpen] = createSignal(false);
  return (
    <Card class="board-how">
      <button type="button" aria-expanded={open()} data-sfx={open() ? 'close' : 'open'} onClick={() => setOpen(!open())}>
        <Icon name="info" class="ui-i" /><span>{t('how')}</span><Icon name="chevron-down" class="ui-i board-how-arrow" />
      </button>
      <Show when={open()}><p>{props.text}</p></Show>
    </Card>
  );
}
