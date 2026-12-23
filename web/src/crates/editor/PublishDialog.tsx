// The question before a level is shared: the editor's, and the Workshop's (ui/workshop.tsx).
import { createSignal, Show } from 'solid-js';
import { signedIn } from '../../shared/account';
import { Icon } from '../../shared/Icon';
import { t } from '../i18n';
import type { PublishResult } from '../state/mine';
import { levelPicture } from './pictures';

const AUTHOR_KEY = 'games.crates.author';

export function PublishDialog(props: { name: string; rows: string[]; onClose: () => void; onPublish: (author: string) => Promise<PublishResult> }) {
  const stored = (() => { try { return localStorage.getItem(AUTHOR_KEY) ?? ''; } catch { return ''; } })();
  const [author, setAuthor] = createSignal(stored);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const picture = () => levelPicture(props.rows, 260, 180);
  async function go() {
    setBusy(true);
    setError(null);
    const a = author().trim();
    try { localStorage.setItem(AUTHOR_KEY, a); } catch { /* storage unavailable */ }
    const r = await props.onPublish(a);
    setBusy(false);
    if (r === 'ok') props.onClose();
    else setError(t('pub.' + r));
  }
  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget && !busy()) props.onClose(); }}>
      <div class="dialog publish-dialog" role="dialog" aria-modal="true" aria-labelledby="publish-head">
        <h2 id="publish-head">{t('publishHead')}</h2>
        <Show when={picture()}><img class="publish-pic" src={picture()} alt="" /></Show>
        <p><b>{props.name}</b></p>
        <Show when={signedIn()} fallback={<p>{t('publishSignIn')}</p>}>
          <p class="muted">{t('publishText')}</p>
          <label class="field">
            <span>{t('publishAuthor')}</span>
            <input type="text" maxLength={60} value={author()} onInput={(e) => setAuthor(e.currentTarget.value)} />
          </label>
        </Show>
        <Show when={error()}><p class="ed-error" role="alert">{error()}</p></Show>
        <div class="row">
          <button type="button" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</button>
          <Show when={signedIn()}>
            <button type="button" class="primary" disabled={busy()} onClick={() => void go()}><Icon name="share-2" /> {t('publishGo')}</button>
          </Show>
        </div>
      </div>
    </div>
  );
}
