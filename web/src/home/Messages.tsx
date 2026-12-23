// What the home page has to tell, as cards between the title and today's challenges, one at a time, the most important
// first: how signing in went, choose a username, sign in, a new version, install. What is there when the page opens is
// shown; what comes later waits for the next visit, or until a card before it is closed, so nothing moves under a
// finger. The questions are asked once: the cross is an answer too (shared/account.ts, shared/InstallHint.tsx keep it).
import { useSearchParams } from '@solidjs/router';
import { createEffect, createSignal, For, Match, Show, Switch, untrack, type JSX } from 'solid-js';
import {
  cleanUsername, playWithoutSignIn, providers, saveUsername, shouldAsk, shouldAskUsername, signedIn, signInEnabled, signInHref, skipUsername, USERNAME, type UsernameResult,
} from '../shared/account';
import { providerName, t as account } from '../shared/account-ui';
import { createI18n } from '../shared/i18n';
import { Icon, ICONS } from '../shared/Icon';
import { dismissInstall, offerInstall } from '../shared/InstallHint';
import { pendingUpdate, updateLater } from '../shared/pwa';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { TextField } from '../shared/ui/TextField';

const { t } = createI18n({
  en: {
    close: 'Close',
    ok: 'You are signed in', okText: 'Your progress now syncs across your devices.',
    failed: 'Signing in did not work', failedText: 'Nothing is lost. Try again in a moment.', again: 'Try again',
    cancelled: 'Signing in was cancelled', cancelledText: 'You can sign in at any time in Settings, Account.',
    name: 'What should others call you?', nameText: 'Your username is in the leaderboard. Your real name is never shown.', noName: 'No username',
    ask: 'Take your progress along?', askText: 'Sign in and play on all your devices. Without an account it stays on this one.', without: 'Play without signing in',
    update: 'A new version is ready', updateText: 'Updating takes a second.', updateNow: 'Update now', later: 'Later',
    install: 'Put the games on your home screen', installText: 'Tap Share, then “Add to Home Screen”. They then work offline too.',
  },
  de: {
    close: 'Schließen',
    ok: 'Du bist angemeldet', okText: 'Dein Fortschritt ist jetzt auf all deinen Geräten.',
    failed: 'Die Anmeldung hat nicht geklappt', failedText: 'Es ist nichts verloren. Versuche es gleich noch einmal.', again: 'Erneut versuchen',
    cancelled: 'Die Anmeldung wurde abgebrochen', cancelledText: 'Anmelden kannst du dich jederzeit in den Einstellungen unter Konto.',
    name: 'Wie sollen andere dich nennen?', nameText: 'Dein Benutzername steht in der Bestenliste. Dein echter Name wird nie gezeigt.', noName: 'Kein Benutzername',
    ask: 'Fortschritt mitnehmen?', askText: 'Melde dich an und spiele auf all deinen Geräten. Ohne Konto bleibt er auf diesem.', without: 'Ohne Anmeldung spielen',
    update: 'Eine neue Version ist bereit', updateText: 'Das Aktualisieren dauert nur einen Moment.', updateNow: 'Jetzt aktualisieren', later: 'Später',
    install: 'Hol die Spiele auf deinen Startbildschirm', installText: 'Tippe auf „Teilen“, dann auf „Zum Home-Bildschirm“. Sie funktionieren dann auch offline.',
  },
});

/** `cross`: what closing it means, in words. `status`: news, read out by itself; the others are questions. */
function Message(props: { title: string; text: string; icon: string; look?: 'ok' | 'bad' | 'quiet'; status?: boolean; cross: string; onClose: () => void; children?: JSX.Element }) {
  return (
    <div role={props.status ? 'status' : undefined}>
      <Card class={`home-msg ${props.look ? `home-msg-${props.look}` : ''}`.trim()} label={props.title}>
        <div class="home-msg-about">
          <span class="home-msg-icon"><Icon name={props.icon} class="ui-i" /></span>
          <div><h2>{props.title}</h2><p>{props.text}</p></div>
        </div>
        {props.children}
        <Button class="home-msg-close" shape="round" kind="quiet" icon="x" label={props.cross} sfx="close" onClick={() => props.onClose()} />
      </Card>
    </div>
  );
}

function Username() {
  const [typed, setTyped] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal<UsernameResult | null>(null);
  const valid = () => USERNAME.test(cleanUsername(typed()));
  const save = async () => {
    if (busy() || !valid()) return;
    setBusy(true);
    const r = await saveUsername(typed()); // taken: this card goes, nobody has to ask any more
    setBusy(false);
    setResult(r);
  };
  const error = () => { const r = result(); return r && r !== 'ok' ? account(`uname.${r}`) : undefined; };
  return (
    <Message icon="user-round" title={t('name')} text={t('nameText')} cross={t('noName')} onClose={() => void skipUsername()}>
      <div class="home-msg-name">
        <TextField label={account('unameLabel')} hideLabel value={typed()} max={40} error={error()} onInput={(v) => { setTyped(v); setResult(null); }} onEnter={() => void save()} />
        <Button kind="gold" disabled={busy() || !valid()} onClick={() => void save()}>{account('unameSave')}</Button>
        <Show when={!error()}><p>{account('unameHint')}</p></Show>
      </div>
    </Message>
  );
}

const ORDER = ['result', 'username', 'ask', 'update', 'install'] as const;
type Kind = (typeof ORDER)[number];
const RESULTS = { ok: { icon: 'circle-check', look: 'ok' }, failed: { icon: 'alert', look: 'bad' }, cancelled: { icon: 'info', look: 'quiet' } } as const;

export function Messages() {
  const [params, setParams] = useSearchParams();
  // how signing in went stands in the address the server came back to
  const result = () => { const r = params.signin; return typeof r === 'string' && Object.hasOwn(RESULTS, r) ? (r as keyof typeof RESULTS) : null; };
  const [again, setAgain] = createSignal(false); // Try again: the sign-ins once more, whatever was answered before
  const [install, setInstall] = createSignal(offerInstall());
  const due: Record<Kind, () => boolean> = {
    result: () => !!result(),
    username: shouldAskUsername,
    ask: () => shouldAsk() || (again() && signInEnabled() && !signedIn()),
    update: () => !!pendingUpdate(),
    install,
  };
  const first = () => untrack(() => ORDER.find((k) => due[k]()) ?? null);
  const [shown, setShown] = createSignal<Kind | null>(first());
  createEffect(() => { const k = shown(); if (k && !due[k]()) setShown(first()); });

  const forget = () => setParams({ signin: undefined }, { replace: true, scroll: false });
  return (
    <Switch>
      <Match when={shown() === 'result' && result()}>
        {(r) => (
          <Message status icon={RESULTS[r()].icon} look={RESULTS[r()].look} title={t(r())} text={t(`${r()}Text`)} cross={t('close')} onClose={forget}>
            <Show when={r() === 'failed' && signInEnabled() && !signedIn()}>
              <div class="home-msg-go"><Button icon="rotate-ccw" onClick={() => { setAgain(true); forget(); }}>{t('again')}</Button></div>
            </Show>
          </Message>
        )}
      </Match>
      <Match when={shown() === 'username'}><Username /></Match>
      <Match when={shown() === 'ask'}>
        <Message icon="cloud" title={t('ask')} text={t('askText')} cross={t('without')} onClose={() => { setAgain(false); playWithoutSignIn(); }}>
          {/* plain links: signing in leaves the app for the provider's page */}
          <div class="home-msg-signin">
            <For each={providers()}>
              {(p) => (
                <a class="ui-btn ui-raised ui-pill" href={signInHref(p, { returnTo: '/' })} rel="nofollow external" aria-label={account('continueWith', { p: providerName(p) })}>
                  <svg class="ui-i" aria-hidden="true"><use href={`${ICONS}#logo-${p}`} /></svg>
                  <span class="ui-btn-text">{providerName(p)}</span>
                </a>
              )}
            </For>
          </div>
        </Message>
      </Match>
      <Match when={shown() === 'update'}>
        <Message status icon="sparkles" title={t('update')} text={t('updateText')} cross={t('later')} onClose={updateLater}>
          <div class="home-msg-go"><Button kind="gold" icon="rotate-ccw" onClick={() => pendingUpdate()?.()}>{t('updateNow')}</Button></div>
        </Message>
      </Match>
      <Match when={shown() === 'install'}>
        <Message icon="monitor-smartphone" title={t('install')} text={t('installText')} cross={t('close')} onClose={() => { dismissInstall(); setInstall(false); }} />
      </Match>
    </Switch>
  );
}
