// The first start's sound setup: sound effects and music start muted, and once the question about signing in is
// answered (or there is none), a dialog lets the player turn on either or both with their sliders. Asked once per
// browser; the settings page has the same rows later. Mounted once, in the router's root (App.tsx).
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { accountPromptOpen } from './account-ui';
import { beginSoundSetup, finishSoundSetup, soundSetupDone } from './audio';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { VolumeRow } from './VolumeRow';

const { t } = createI18n({
  en: {
    title: 'Sound and music',
    text: 'Both are off for now. Turn on what you would like to hear with the sliders. You can change it any time in the settings.',
    sfx: 'Sound effects', music: 'Music', done: 'Done',
  },
  de: {
    title: 'Ton und Musik',
    text: 'Beides ist vorerst aus. Schalte mit den Reglern ein, was du hören möchtest. Ändern kannst du es jederzeit in den Einstellungen.',
    sfx: 'Soundeffekte', music: 'Musik', done: 'Fertig',
  },
});

const [pending, setPending] = createSignal(!soundSetupDone());
/** Whether the sound setup is still to come or open (what comes after it at the first start waits). */
export const soundSetupOpen = pending;

export function SoundSetup() {
  if (pending()) beginSoundSetup();
  const close = () => { finishSoundSetup(); setPending(false); };
  const shown = () => pending() && !accountPromptOpen();
  // (caught first: a game's dialog underneath must not close with it)
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && shown()) { e.stopImmediatePropagation(); if (!e.repeat) close(); } };
  onMount(() => window.addEventListener('keydown', onKey, true));
  onCleanup(() => window.removeEventListener('keydown', onKey, true));
  return (
    <Show when={shown()}>
      <div class="overlay sound-setup" role="dialog" aria-modal="true" aria-labelledby="sound-setup-title">
        <div class="dialog">
          <Icon name="volume-2" />
          <h2 id="sound-setup-title">{t('title')}</h2>
          <p class="muted">{t('text')}</p>
          <VolumeRow channel="sfx" icon="volume-2" label={t('sfx')} />
          <VolumeRow channel="music" icon="music" label={t('music')} />
          <button type="button" class="primary" data-sfx="close" onClick={close}>{t('done')}</button>
        </div>
      </div>
    </Show>
  );
}
