// Sharing a level, for good: its picture, its name (the last chance to change it) and the player's. Without an account it
// offers to sign in. What goes wrong is said in it, and all that was typed stays.
import { createSignal, For, onCleanup, Show, type JSX } from 'solid-js';
import { providers, signedIn, signInHref, type Provider } from '../account';
import { providerName } from '../account-ui';
import { Icon, ICONS } from '../Icon';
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
      <Show when={p.only} fallback={<svg class="ui-i" aria-hidden="true"><use href={`${ICONS}#logo-${p.by}`} /></svg>}><Icon name="user-round" class="ui-i" /></Show>
      <span class="ui-btn-text">{p.only ? t('signIn') : providerName(p.by)}</span>
    </a>
  );
  const Cancel = () => <Button sfx="close" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</Button>;
  return (
    <Dialog class="ui-share" width={layout() === 'phone-side' ? 720 : 366} label={t('shareTitle')} title={t('shareTitle')} text="start" cross={false} onClose={busy() ? undefined : props.onClose}
      picture={<div class="ui-share-picture">{props.picture()}</div>}
      actions={
        <Show when={known()} fallback={<><Cancel /><For each={providers()}>{(p) => <SignIn by={p} only={providers().length === 1} />}</For></>}>
          <Cancel />
          <Button kind="gold" icon={failed() ? 'rotate-ccw' : 'share-2'} disabled={!ready()} onClick={() => void go()}>{t(busy() ? 'sharing' : failed() ? 'again' : 'shareGo')}</Button>
        </Show>
      }>
      <div class="ui-share-in">
        <Show when={known()} fallback={<><strong class="ui-share-name">{props.name.trim() || t('untitled')}</strong><p>{t('signInText')}</p></>}>
          <p>{t('shareText')}</p>
          <TextField label={t('nameLabel')} value={props.name} max={MOST} disabled={busy()} onInput={props.onName} onEnter={() => void go()} />
          <TextField label={t('author')} value={author()} max={MOST} disabled={busy()} onInput={setAuthor} onEnter={() => void go()} />
          <Show when={failed()}>{(why) => <p class="ui-share-failed" role="alert"><Icon name="alert" class="ui-i" /><span>{t(`share.${why()}`)}</span></p>}</Show>
        </Show>
      </div>
    </Dialog>
  );
}
