// Sharing a level, for good: its picture, its name (the last chance to change it) and the player's. Without an account it
// offers to sign in. What goes wrong is said in it, and all that was typed stays.
import { createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { providers, signedIn, signInHref, username, type Provider } from '../account';
import { providerName } from '../account-ui';
import { Icon, iconHref } from '../Icon';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { TextField } from '../ui/TextField';
import type { Shared } from './editor';
import { t } from './strings';
import './share-dialog.css';

const MOST = 60; // letters of a name

/**
 * `picture`: of the level; `authorKey`: where the player's name is kept on the device, `author`: until there is one;
 * `onShare`: saves and shares; `address`: saves and gives the editor's address, which signing in comes back to.
 */
export function ShareDialog(props: {
  name: string; onName: (n: string) => void; picture: () => JSX.Element; authorKey: string; author?: string;
  onShare: (author: string) => Promise<Shared>; address: () => string; onClose: () => void;
}) {
  const kept = () => { try { return localStorage.getItem(props.authorKey); } catch { return null; } };
  const [author, setAuthor] = createSignal(kept() ?? props.author ?? '');
  const [busy, setBusy] = createSignal(false), [failed, setFailed] = createSignal<Exclude<Shared, 'ok'> | null>(null);
  let open = true;
  onCleanup(() => { open = false; });
  // the server may know better than the app that nobody is signed in any more
  const known = () => signedIn() && failed() !== 'signin';
  const ready = () => !busy() && !!props.name.trim();
  async function go() {
    if (!ready()) return;
    setBusy(true); setFailed(null);
    const by = author().trim();
    try { localStorage.setItem(props.authorKey, by); } catch { /* storage unavailable */ }
    const r = await props.onShare(by).catch(() => 'error' as const);
    if (!open) return;
    setBusy(false);
    if (r === 'ok') props.onClose(); else setFailed(r);
  }
  // signing in leaves the app: the level is saved first, and only then it is known where to come back to
  const SignIn = (p: { by: Provider; only: boolean }) => (
    <a class={`ui-btn ui-pill ${p.only ? 'ui-gold' : 'ui-raised'}`} href={signInHref(p.by)} rel="nofollow external" onClick={(e) => { e.currentTarget.href = signInHref(p.by, { returnTo: props.address() }); }}>
      <Show when={p.only} fallback={<svg class="ui-i" aria-hidden="true"><use href={iconHref(`logo-${p.by}`)} /></svg>}><Icon name="user-round" class="ui-i" /></Show>
      <span class="ui-btn-text">{p.only ? t('signIn') : providerName(p.by)}</span>
    </a>
  );
  const side = () => layout() === 'phone-side', many = () => !known() && providers().length > 1;
  const Picture = () => <div class="ui-share-picture">{props.picture()}</div>;
  /** The fields may leave no room for it: it is brought into view. */
  const Failed = (p: { why: Exclude<Shared, 'ok'> }) => {
    let el!: HTMLParagraphElement;
    onMount(() => el.scrollIntoView?.({ block: 'nearest' }));
    return <p class="ui-share-failed" role="alert" ref={el}><Icon name="alert" class="ui-i" /><span>{t(`share.${p.why}`)}</span></p>;
  };
  const Cancel = () => <Button sfx="close" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</Button>;
  return (
    <Dialog class={many() ? 'ui-share ui-share-many' : 'ui-share'} width={side() ? 720 : 366} label={t('shareTitle')} title={t('shareTitle')} text="start" cross={false} onClose={busy() ? undefined : props.onClose}
      picture={<Show when={side()}><Picture /></Show>}
      actions={
        <Show when={known()} fallback={<Show when={many()} fallback={<><Cancel /><For each={providers()}>{(p) => <SignIn by={p} only />}</For></>}><For each={providers()}>{(p) => <SignIn by={p} only={false} />}</For><Cancel /></Show>}>
          <Cancel />
          <Button kind="gold" icon={failed() ? 'rotate-ccw' : 'share-2'} disabled={!ready()} onClick={() => void go()}>{t(busy() ? 'sharing' : failed() ? 'again' : 'shareGo')}</Button>
        </Show>
      }>
      <div class="ui-share-in">
        <Show when={!side()}><Picture /></Show>
        <Show when={known()} fallback={<><strong class="ui-share-name">{props.name.trim() || t('untitled')}</strong><p>{t('signInText')}</p></>}>
          <p>{t('shareText')}</p>
          <TextField label={t('nameLabel')} placeholder={t('nameFirst')} value={props.name} max={MOST} disabled={busy()} onInput={props.onName} onEnter={() => void go()} />
          <TextField label={t('author')} value={author()} max={MOST} disabled={busy()} onInput={setAuthor} onEnter={() => void go()} />
          <Show when={failed()}>{(why) => <Failed why={why()} />}</Show>
        </Show>
      </div>
    </Dialog>
  );
}

/** The same from the Workshop: the name typed is the level's from the moment it is used. `find`: the level as it is then, as it may have changed on another device. */
export function ShareOwn<M extends { id: string; name: string }>(props: {
  game: string; level: M; picture: () => JSX.Element; find: (id: string) => M | null; rename: (l: M, name: string) => void; publish: (id: string, author: string) => Promise<Shared>; onClose: () => void;
}) {
  const { id, name: before } = props.level;
  const [name, setName] = createSignal(before);
  const keep = () => { const l = props.find(id), n = name().trim(); if (l && n && n !== l.name) props.rename(l, n); };
  return (
    <ShareDialog name={name()} onName={setName} picture={props.picture} authorKey={`games.${props.game}.author`} author={username() ?? undefined}
      onShare={(author) => { keep(); return props.publish(id, author); }} address={() => { keep(); return `/${props.game}#workshop`; }} onClose={props.onClose} />
  );
}
