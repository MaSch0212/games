// A sound channel's row: its switch, its volume slider and the volume in per cent. On the settings page and in the
// question about sound the first time the app is opened (SoundAsk.tsx).
import { audioPrefs, setOn, setVolume, sfx, type Channel } from './audio';
import { createI18n } from './i18n';
import { Icon } from './Icon';

const { t } = createI18n({
  en: { mute: 'Mute: {what}', unmute: 'Turn on: {what}', volume: 'Volume: {what}' },
  de: { mute: 'Stumm: {what}', unmute: 'Einschalten: {what}', volume: 'Lautstärke: {what}' },
});

/** A channel's switch (the speaker or note, crossed out when off), its volume and the volume in per cent. */
export function VolumeRow(props: { channel: Channel; icon: string; label: string }) {
  const p = () => audioPrefs()[props.channel];
  const on = () => p().on && p().volume > 0;
  const toggle = () => {
    setOn(props.channel, !on());
    if (!on()) return;
    if (p().volume <= 0) setVolume(props.channel, props.channel === 'sfx' ? 0.5 : 0.25);
    sfx('toggle'); // after switching on: the effects can be heard again
  };
  // The effects' volume is heard while it changes: a sound at the new volume as the slider moves (at most every 120 ms,
  // so a drag does not rattle) and once more where it is let go. The music's is heard in the music itself.
  let last = 0;
  const preview = (end = false) => {
    if (props.channel !== 'sfx') return;
    const now = performance.now();
    if (now - last < (end ? 60 : 120)) return;
    last = now;
    sfx('pickup');
  };
  return (
    <div class="volume-row" classList={{ off: !on() }}>
      <button type="button" class="volume-switch" data-sfx="none" aria-pressed={!on()}
        aria-label={t(on() ? 'mute' : 'unmute', { what: props.label })} title={t(on() ? 'mute' : 'unmute', { what: props.label })} onClick={toggle}>
        <Icon name={on() ? props.icon : 'volume-x'} />
      </button>
      <span class="volume-name">{props.label}</span>
      <input type="range" min="0" max="100" step="5" value={Math.round(p().volume * 100)} aria-label={t('volume', { what: props.label })}
        aria-valuetext={`${Math.round(p().volume * 100)} %`}
        onInput={(e) => { setVolume(props.channel, Number(e.currentTarget.value) / 100); preview(); }}
        onChange={() => preview(true)} />
      <output class="volume-value">{on() ? `${Math.round(p().volume * 100)} %` : '–'}</output>
    </div>
  );
}
