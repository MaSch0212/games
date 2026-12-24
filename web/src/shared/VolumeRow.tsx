// A sound channel's row: its switch, its name and volume, and the slider. In the settings and in the question about
// sound at the first start (SoundSetup.tsx). A muted channel keeps its volume, drawn grey, so the switch always turns
// it on at something that can be heard; moving the slider turns it on too.
import { audioPrefs, setOn, setVolume, sfx, usualVolume, type Channel } from './audio';
import { createI18n } from './i18n';
import { Button } from './ui/Button';
import { Slider } from './ui/Slider';
import './volume-row.css';

const { t } = createI18n({
  en: { mute: 'Mute: {what}', unmute: 'Turn on: {what}', volume: 'Volume: {what}', muted: 'Muted', mutedAt: '{v}, muted' },
  de: { mute: 'Stumm: {what}', unmute: 'Einschalten: {what}', volume: 'Lautstärke: {what}', muted: 'Stumm', mutedAt: '{v}, stumm' },
});

/** Whether a channel can be heard. */
export const heard = (c: Channel) => audioPrefs()[c].on && audioPrefs()[c].volume > 0;

/** `icon`: the switch's while the channel is on (a speaker crossed out when it is not). */
export function VolumeRow(props: { channel: Channel; icon: string; label: string }) {
  const percent = () => Math.round(audioPrefs()[props.channel].volume * 100);
  const on = () => heard(props.channel);
  const toggle = () => {
    if (on()) { setOn(props.channel, false); sfx('off'); return; } // heard for the music; the effects are silent by then
    if (percent() <= 0) setVolume(props.channel, usualVolume(props.channel)); // muted by the slider, or by an older first start
    setOn(props.channel, true);
    sfx('on'); // after switching on: the effects can be heard again
  };
  // The effects' volume is heard while it changes: a sound at the new volume as the slider moves (at most every 120 ms,
  // so a drag does not rattle) and once more where it is let go. The music's is heard in the music itself.
  let last = 0;
  const preview = (end = false) => {
    if (props.channel !== 'sfx') return;
    const now = performance.now();
    if (now - last < (end ? 60 : 120)) return;
    last = now;
    sfx('slide');
  };
  return (
    <div class="ui-volume" classList={{ 'ui-volume-off': !on() }}>
      <Button class="ui-volume-switch" shape="round" sfx="none" pressed={!on()} icon={on() ? props.icon : 'volume-x'}
        label={t(on() ? 'mute' : 'unmute', { what: props.label })} onClick={toggle} />
      <div class="ui-volume-main">
        <div class="ui-volume-words"><span>{props.label}</span><span class="ui-volume-value">{on() ? `${percent()} %` : t('muted')}</span></div>
        <Slider label={t('volume', { what: props.label })} value={percent()} min={0} max={100} step={5} muted={!on()}
          text={(v) => (on() ? `${v} %` : t('mutedAt', { v: `${v} %` }))}
          onChange={(v) => { setVolume(props.channel, v / 100); preview(); }} onEnd={() => preview(true)} />
      </div>
    </div>
  );
}
