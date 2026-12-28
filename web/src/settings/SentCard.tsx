// Your feedback: what the player sent (shared/feedback.ts), each with what has become of it and its issue on GitHub.
// Without any there is no card.
import { createResource, For, Show } from 'solid-js';
import { signedIn } from '../shared/account';
import { feedbackOn, loadSent } from '../shared/feedback';
import { dateLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Part } from './parts';
import { lang, t } from './strings';

export function SentCard() {
  const [sent] = createResource(() => feedbackOn() && { signedIn: signedIn() }, loadSent);
  const day = (at: string) => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(dateLang(lang)); };
  return (
    <Show when={sent()?.length}>
      <Part icon="megaphone" title={t('sent')}>
        <ul class="set-sent">
          <For each={sent()}>
            {(s) => (
              <li>
                <a href={s.url || undefined} target="_blank" rel="noopener">
                  <Icon name={s.kind === 'bug' ? 'alert' : 'lightbulb'} class="ui-i" />
                  <span><strong>{s.title}</strong><small>{[`#${s.number}`, day(s.at)].filter(Boolean).join(' · ')}</small></span>
                  <Show when={s.state}>{(state) => <b data-state={state()}>{t(`sent.${state()}`)}</b>}</Show>
                </a>
              </li>
            )}
          </For>
        </ul>
        <p>{t('sentText')}</p>
      </Part>
    </Show>
  );
}
