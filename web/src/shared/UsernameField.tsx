// Stand-in for the settings' UsernameField, made at the same time: the same props, nothing more.
import { createSignal, onMount } from 'solid-js';
import { cleanUsername, saveUsername, USERNAME, type UsernameResult } from './account';
import { t } from './account-ui';
import { Button } from './ui/Button';
import { TextField } from './ui/TextField';

export function UsernameField(props: { onSaved?: () => void; onClose: () => void; start?: string }) {
  let input!: HTMLInputElement;
  const [typed, setTyped] = createSignal(props.start ?? '');
  const [result, setResult] = createSignal<UsernameResult | null>(null);
  const save = async () => {
    if (!USERNAME.test(cleanUsername(typed()))) return;
    const r = await saveUsername(typed());
    setResult(r);
    if (r === 'ok') props.onSaved?.();
  };
  const error = () => { const r = result(); return r && r !== 'ok' ? t(`uname.${r}`) : undefined; };
  onMount(() => input.focus());
  return (
    <div>
      <TextField ref={(el) => { input = el; }} label={t('unameLabel')} hideLabel value={typed()} max={40} error={error()} onInput={(v) => { setTyped(v); setResult(null); }} onEnter={() => void save()} onEscape={() => props.onClose()} />
      <Button kind="gold" onClick={() => void save()}>{t('unameSave')}</Button>
    </div>
  );
}
