// The first start's question about sound: effects and music start muted, their sliders already at the usual volumes, so
// a tap on a speaker turns that one on. Done (Escape, or a tap beside it) keeps what is set here. Asked once per browser, before
// the beta notice and What's new; the settings page has the same rows. Mounted once, in the router's root (App.tsx).
import { createSignal, Show } from 'solid-js';
import { beginSoundSetup, finishSoundSetup, soundSetupDone } from './audio';
import { createI18n } from './i18n';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Pim } from './ui/Pim';
import { heard, VolumeRow } from './VolumeRow';
import './sound-setup.css';

const { t } = createI18n({
  en: {
    label: 'Sound and music', title: 'Would you like some sound?',
    text: 'Turn on what you would like to hear. You can change it any time in Settings.',
    sfx: 'Sound effects', music: 'Music', done: 'Done',
  },
  de: {
    label: 'Ton und Musik', title: 'Möchtest du etwas hören?',
    text: 'Schalte ein, was du hören möchtest. Ändern kannst du es jederzeit in den Einstellungen.',
    sfx: 'Soundeffekte', music: 'Musik', done: 'Fertig',
  },
});

const [pending, setPending] = createSignal(!soundSetupDone());
/** Whether the sound setup is still to come or open (what comes after it at the first start waits). */
export const soundSetupOpen = pending;

export function SoundSetup() {
  if (pending()) beginSoundSetup();
  const close = () => { finishSoundSetup(); setPending(false); };
  return (
    <Show when={pending()}>
      <Dialog class="sound-setup" label={t('label')} title={t('title')} onClose={close} cross={false}
        picture={<div class="ui-pim-close"><Pim size={127} motion="bob" mood={heard('sfx') || heard('music') ? 'happy' : 'idle'} /></div>}
        actions={<Button kind="gold" icon="check" sfx="close" onClick={close}>{t('done')}</Button>}>
        {t('text')}
        <div class="sound-setup-rows">
          <VolumeRow channel="sfx" icon="volume-2" label={t('sfx')} />
          <VolumeRow channel="music" icon="music" label={t('music')} />
        </div>
      </Dialog>
    </Show>
  );
}
