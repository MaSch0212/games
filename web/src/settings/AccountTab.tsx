// The account: the username, how syncing goes, the sign-ins, signing out and deleting it; signed out what it is good for.
import { createSignal, For, Show } from 'solid-js';
import { deleteAccount, identities, PROVIDERS, providers, signedIn, signOut, sync, unlink, username } from '../shared/account';
import { providerName, SignInButtons, SignInLink } from '../shared/account-ui';
import { dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Avatar } from '../shared/ui/Avatar';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Pim } from '../shared/ui/Pim';
import { ask } from '../shared/ui/Question';
import { UsernameField } from '../shared/UsernameField';
import { Part, Row, Sides } from './parts';
import { SentCard } from './SentCard';
import { lang, t } from './strings';

type Sure = { /** asked before signing in, which leaves the page */ sure: () => Promise<boolean> };

export const AccountTab = (props: Sure) => <Show when={signedIn()} fallback={<Out sure={props.sure} />}><In sure={props.sure} /></Show>;

function Out(props: Sure) {
  return (
    <Sides
      left={<Card class="set-card set-lit set-out"><Pim size={160} motion="bob" mood="happy" /><div><h2>{t('outTitle')}</h2><p>{t('outText')}</p></div></Card>}
      right={<><Card class="set-card"><SignInButtons sure={props.sure} /></Card><SentCard /></>}
      under={
        <Card class="set-card">
          <For each={[['circle-check', 'outKept'], ['podium', 'outName'], ['monitor-smartphone', 'outWithout']]}>
            {([icon, text]) => <div class="set-point"><Icon name={icon} class="ui-i" /><p>{t(text)}</p></div>}
          </For>
        </Card>
      }
    />
  );
}

/** When it was: "just now", "5 minutes ago", later the date. */
function when(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return t('justNow');
  const ago = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (minutes < 60) return ago.format(-minutes, 'minute');
  return minutes < 60 * 24 ? ago.format(-Math.round(minutes / 60), 'hour') : new Date(at).toLocaleDateString(dateLang(lang));
}

const SYNC_ICON = { idle: 'cloud', syncing: 'cloud', ok: 'circle-check', offline: 'cloud-off', error: 'alert' };
function SyncLine() {
  // synced on an earlier visit and nothing since: that still holds
  const status = () => (sync().status === 'idle' && sync().at ? 'ok' : sync().status);
  return (
    <span class="set-sync" data-status={status()} role="status">
      <Icon name={SYNC_ICON[status()]} class="ui-i" /><span>{t(`sync.${status()}`, { when: sync().at ? when(sync().at!) : '' })}</span>
    </span>
  );
}

/** The player's sign, as on the leaderboard. */
const Face = (props: { name: string | null }) => (
  <Show when={props.name} fallback={<span class="set-face-none" aria-hidden="true"><Icon name="user-round" class="ui-i" /></span>}>
    {(name) => <Avatar name={name()} size={64} />}
  </Show>
);

function NameCard() {
  const [naming, setNaming] = createSignal(false);
  let box!: HTMLDivElement;
  const open = () => { setNaming(true); box.querySelector('input')?.focus(); };
  const close = () => { setNaming(false); box.querySelector<HTMLElement>('.set-name-open')?.focus(); };
  return (
    <Card class="set-card set-lit set-name">
      <div class="set-name-in" ref={box}>
        <div class="set-name-head">
          <Face name={username()} />
          <div><h2>{username() ?? t('noName')}</h2><SyncLine /></div>
          <Show when={username() && !naming()}><Button class="set-name-open" shape="round" icon="pencil" label={t('change')} sfx="open" onClick={open} /></Show>
        </div>
        <p>{t(username() ? 'nameText' : 'noNameText')}</p>
        <Show when={naming()} fallback={<Show when={!username()}><Button class="set-name-open" kind="gold" icon="pencil" sfx="open" onClick={open}>{t('choose')}</Button></Show>}>
          <UsernameField start={username() ?? ''} onSaved={close} onClose={close} cross="raised" />
        </Show>
      </div>
    </Card>
  );
}

function In(props: Sure) {
  const [busy, setBusy] = createSignal(false);
  const [failed, setFailed] = createSignal<'signIns' | 'account' | null>(null); // the card in which something did not work
  const act = async (where: 'signIns' | 'account', f: () => Promise<boolean>) => {
    setBusy(true); setFailed(null);
    const done = await f();
    setFailed(done ? null : where); setBusy(false);
  };
  const remove = async () => {
    if (await ask({ title: t('deleteAsk'), text: t('deleteText'), yes: t('deleteShort'), no: t('keep'), yesIcon: 'trash-2', noIcon: 'x', danger: true })) await act('account', deleteAccount);
  };
  const mine = () => [...(identities() ?? [])].sort((a, b) => PROVIDERS.indexOf(a.provider) - PROVIDERS.indexOf(b.provider));
  const others = () => providers().filter((p) => !mine().some((i) => i.provider === p));
  const Failed = (p: { where: 'signIns' | 'account' }) => <Show when={failed() === p.where}><p class="set-failed" role="alert">{t('failed')}</p></Show>;
  return (
    <Sides
      left={<NameCard />}
      right={<>
        <Part icon="cloud" title={t('signIns')}>
          <ul class="set-signins">
            <For each={mine()}>
              {(i) => (
                <li>
                  <span class="set-logo"><Icon name={`logo-${i.provider}`} class="ui-i" /></span>
                  <div><strong>{providerName(i.provider)}</strong><span>{[i.name, i.email].filter(Boolean).join(' · ')}</span></div>
                  <Show when={mine().length > 1}>
                    <Button class="set-link" kind="quiet" label={t('removeLabel', { p: providerName(i.provider) })} disabled={busy()} onClick={() => void act('signIns', () => unlink(i.provider))}>{t('remove')}</Button>
                  </Show>
                </li>
              )}
            </For>
          </ul>
          <Show when={others().length}>
            <ul class="set-signins set-more">
              <For each={others()}>
                {(p) => (
                  <li>
                    <span class="set-logo"><Icon name={`logo-${p}`} class="ui-i" /></span>
                    <div><strong>{providerName(p)}</strong></div>
                    <SignInLink provider={p} link name={t('linkLabel', { p: providerName(p) })} text={t('link')} sure={props.sure} />
                  </li>
                )}
              </For>
            </ul>
          </Show>
          <p>{t('linkText')}</p>
          <Failed where="signIns" />
        </Part>
        <SentCard />
      </>}
      under={
        <Card class="set-card">
          <Row title={t('signOut')} text={t('stays')}><Button icon="log-out" disabled={busy()} onClick={() => void act('account', signOut)}>{t('signOut')}</Button></Row>
          <Row title={t('delete')} text={t('stays')}><Button class="set-delete" label={t('delete')} popup="dialog" sfx="open" disabled={busy()} onClick={() => void remove()}>{t('deleteShort')}</Button></Row>
          <Failed where="account" />
        </Card>
      }
    />
  );
}
