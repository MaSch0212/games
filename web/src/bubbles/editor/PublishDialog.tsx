// The question before a level is shared: the editor's, and the Workshop's (ui/workshop.tsx).
import { createSignal, Show } from 'solid-js';
import { signedIn, username } from '../../shared/account';
import { Icon } from '../../shared/Icon';
import { EDITOR_COLS } from '../core/check.js';
import { levelPicture } from '../game/level-picture';
import { t } from '../i18n';
import type { PublishResult } from '../state/mine';

const AUTHOR_KEY = 'games.bubbles.author';

export function PublishDialog(props: { name: string; rows: string[]; onClose: () => void; onPublish: (author: string) => Promise<PublishResult> }) {
  const known = (() => { try { return localStorage.getItem(AUTHOR_KEY); } catch { return null; } })();
  const [author, setAuthor] = createSignal(known ?? username() ?? '');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const picture = () => levelPicture({ id: 'publish:' + props.rows.join('|'), rows: props.rows, cols: EDITOR_COLS }, 240);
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
          <button type="button" data-sfx="close" disabled={busy()} onClick={() => props.onClose()}>{t('cancel')}</button>
          <Show when={signedIn()}>
            <button type="button" class="primary" disabled={busy()} onClick={() => void go()}><Icon name="share-2" /> {t('publishGo')}</button>
          </Show>
        </div>
      </div>
    </div>
  );
}
