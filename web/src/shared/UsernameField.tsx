// The field to choose or change the username, in a card: in the settings, on the leaderboard and in the question on the
// home page. Its cross lies in the card's top right corner (--name-x-top, --name-x-right move it). It does not take the
// focus by itself: whoever opens it by a button gives it to the input.
import { createSignal, Show, untrack } from 'solid-js';
import { cleanUsername, saveUsername, username, type UsernameResult } from './account';
import { t } from './account-ui';
import { Button } from './ui/Button';
import { TextField } from './ui/TextField';
import './username-field.css';

/** `start`: what stands in it at first. `cross`: raised where it stands in a row with the name (the settings), else flat in the corner. `onSaved`: the server took the name, or its removal, which is offered to who has one. */
export function UsernameField(props: { onSaved?: () => void; onClose: () => void; start?: string; cross?: 'quiet' | 'raised' }) {
  const [typed, setTyped] = createSignal(untrack(() => props.start ?? ''));
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal<UsernameResult | null>(null);
  const name = () => cleanUsername(typed());
  /** (a name that cannot be is sent off too: the answer says why) */
  const ready = () => !busy() && !!name() && name() !== username();
  const send = async (to: string) => {
    if (busy()) return;
    setBusy(true);
    const r = await saveUsername(to);
    setBusy(false);
    setResult(r);
    if (r === 'ok') props.onSaved?.();
  };
  const error = () => { const r = result(); return r && r !== 'ok' ? t(`uname.${r}`) : undefined; };
  return (
    <div class="ui-name">
      <TextField label={t('unameLabel')} hideLabel value={typed()} max={40} error={error()} onInput={(v) => { setTyped(v); setResult(null); }}
        onEnter={() => { if (ready()) void send(typed()); }} onEscape={() => props.onClose()} />
      <Button kind="gold" disabled={!ready()} onClick={() => void send(typed())}>{t('unameSave')}</Button>
      <Show when={!error()}><p class="ui-name-hint">{t('unameHint')}</p></Show>
      <Show when={username()}>
        <Button class="ui-name-remove" icon="trash-2" disabled={busy()} onClick={() => void send('')}>{t('unameClear')}</Button>
      </Show>
      <Button class="ui-name-close" shape="round" kind={props.cross ?? 'quiet'} icon="x" label={t(username() ? 'unameClose' : 'unameStay')} sfx="close" onClick={() => props.onClose()} />
    </div>
  );
}
