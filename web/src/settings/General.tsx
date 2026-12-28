// What everyone sets once: sound, the controls on a touch screen, what only one game has, the look and the language.
import { For, Show } from 'solid-js';
import { tr } from '../crates/i18n';
import { testing } from '../crates/state/testing';
import { HOLIDAY_ICON, HOLIDAYS, holidaysOn, previewHoliday, previewShown, setHolidaysOn, type Preview } from '../shared/holiday';
import { signInEnabled } from '../shared/account';
import { chosenLang, LANGUAGES, setLang } from '../shared/i18n';
import { clicksSwapped, colourShapes, dpadShown, leftHanded, setClicksSwapped, setColourShapes, setDpadShown, setLeftHanded, setTouchSwitch, touchSwitch } from '../shared/prefs';
import { chosenTheme, setTheme, type Theme } from '../shared/theme';
import { Choice } from '../shared/ui/Choice';
import { Toggle } from '../shared/ui/Toggle';
import { VolumeRow } from '../shared/VolumeRow';
import { Part, pickByKey, Row, Sides } from './parts';
import { SentCard } from './SentCard';
import { t } from './strings';

/** A phone on its side with its buttons at the left or the right. */
const Hand = (props: { side: 'left' | 'right' }) => {
  const on = () => leftHanded() === (props.side === 'left');
  return (
    <button type="button" role="radio" class="set-pick" aria-checked={on() ? 'true' : 'false'} tabIndex={on() ? 0 : -1} onClick={() => setLeftHanded(props.side === 'left')}>
      <span class="set-hand" data-side={props.side} aria-hidden="true"><i /><i /></span>
      <span>{t(props.side)}</span>
    </button>
  );
};

const PREVIEWS = HOLIDAYS.flatMap((h): Preview[] => (h === 'christmas' ? ['christmas', 'christmaseve'] : [h]));
const previewName = (p: Preview) => (p === 'christmas' ? t('previewAdvent') : p === 'christmaseve' ? t('previewEve') : tr('holiday.', p));

/** `sure`: asked before the language changes, which loads the app again. */
export function General(props: { sure: () => Promise<boolean> }) {
  const language = async (id: string) => { if (await props.sure()) setLang(id === 'device' ? null : id); };
  return (<>
    <Sides
      left={<>
        <Part icon="volume-2" title={t('sound')}>
          <VolumeRow channel="sfx" icon="volume-2" label={t('sfx')} />
          <VolumeRow channel="music" icon="music" label={t('music')} />
        </Part>
        <Part icon="gamepad-2" title={t('controls')}>
          <strong>{t('hand')}</strong>
          <div class="set-hands" role="radiogroup" aria-label={t('hand')} onKeyDown={pickByKey}><Hand side="left" /><Hand side="right" /></div>
          <p>{t('handText')}</p>
        </Part>
      </>}
      right={<>
        <Part icon="sun-moon" title={t('look')}>
          <Choice label={t('look')} gold wide value={chosenTheme() ?? 'device'} onChange={(v) => setTheme(v === 'device' ? null : (v as Theme))}
            options={[{ id: 'device', name: t('device'), icon: 'monitor-smartphone' }, { id: 'light', name: t('light'), icon: 'sun-moon' }, { id: 'dark', name: t('dark'), icon: 'moon' }]} />
          <Row title={t('shapes')} text={t('shapesText')}><Toggle label={t('shapes')} on={colourShapes()} onChange={setColourShapes} /></Row>
          <Row title={t('holidays')} text={t('holidaysText')}><Toggle label={t('holidays')} on={holidaysOn()} onChange={setHolidaysOn} /></Row>
          <Show when={testing()}>
            <Row title={t('preview')} text={t('previewText')}>
              <select class="set-select" aria-label={t('preview')} onChange={(e) => previewHoliday((e.currentTarget.value || null) as Preview | null)}>
                <option value="" selected={previewShown() === null}>{t('previewNone')}</option>
                <For each={PREVIEWS}>{(p) => <option value={p} selected={previewShown() === p}>{HOLIDAY_ICON[p === 'christmaseve' ? 'christmas' : p]} {previewName(p)}</option>}</For>
              </select>
            </Row>
          </Show>
        </Part>
        <Part icon="languages" title={t('language')}>
          <Choice label={t('language')} gold wide value={chosenLang() ?? 'device'} onChange={(v) => void language(v)}
            options={[{ id: 'device', name: t('device') }, ...LANGUAGES.map((l) => ({ id: l.code, name: l.name }))]} />
        </Part>
        <Show when={!signInEnabled()}><SentCard /></Show>
      </>}
    />
    {/* what only one game has: a card for each game */}
    <section class="set-games" aria-labelledby="set-games">
      <h2 id="set-games">{t('games')}</h2>
      <Sides
        left={<Part icon="package" title="Crates">
          <Row title={t('arrows')} text={t('arrowsText')}><Toggle label={t('arrows')} on={dpadShown()} onChange={setDpadShown} /></Row>
        </Part>}
        right={<Part icon="hexagon" title="Hive">
          <Row title={t('clicks')} text={t(clicksSwapped() ? 'clicksOn' : 'clicksOff')}><Toggle label={t('clicks')} on={clicksSwapped()} onChange={setClicksSwapped} /></Row>
          <Row title={t('touchSwitch')} text={t('touchSwitchText')}><Toggle label={t('touchSwitch')} on={touchSwitch()} onChange={setTouchSwitch} /></Row>
        </Part>}
      />
    </section>
  </>);
}
