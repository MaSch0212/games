// The help: the basics (on the first level, through Help, or from the menu) and a card for each clue the level has
// that the player has not met, one card at a time (shared/Carousel.tsx), each with a small scene and a line about it.
import { Show } from 'solid-js';
import { Carousel } from '../../shared/Carousel';
import { Icon } from '../../shared/Icon';
import { leftHanded, setLeftHanded } from '../../shared/prefs';
import { t } from '../i18n';
import { ControlScene } from './ControlScene';
import { TutorialScene } from './TutorialScene';
import { CARDS, CONTROLS } from './tutorial-scenes.js';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * review: opened by the player (Help), so it has an × to close it from any card. onGuide: a button to the strategy
 * guide (GuideDialog.tsx) below the cards.
 */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; onClose: () => void; onGuide?: () => void }) {
  const h = props;
  return (
    <div class="overlay">
      <div class="dialog hive-help">
        <h2>{h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={() => h.onClose()} onClose={h.review ? () => h.onClose() : undefined} slides={[
          ...(h.basics ? ['basics'] : []).concat(h.feats).flatMap((f) => (CARDS[f as keyof typeof CARDS] ?? []).map((scene) => ({
            section: f === 'basics' ? t('tut.basics') : t(`feat.${f}.title`),
            body: (active: () => boolean) => (
              <>
                <TutorialScene id={scene} active={active} />
                <p>{t(`scene.${scene}`)}</p>
              </>
            ),
          }))),
          ...(h.basics ? CONTROLS.map((id) => ({
            section: t('tut.controls'),
            body: (active: () => boolean) => (
              <>
                <ControlScene id={id} touch={touchScreen()} active={active} />
                <p>{t(`ctl.${id}.${touchScreen() ? 'touch' : 'mouse'}`)}</p>
                {id === 'pause' && <p>{t('swiftHelp')}</p>}
                {/* a touch screen's buttons stand at the side of the board: which side, here (shared with the other games) */}
                {id === CONTROLS[CONTROLS.length - 1] && touchScreen() && (
                  <label class="switch">
                    <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
                    <span>{t('leftHanded')}</span>
                  </label>
                )}
              </>
            ),
          })) : []),
        ]} />
        <Show when={h.onGuide}>
          {(guide) => <button type="button" class="hive-guide-link" data-sfx="open" onClick={() => guide()()}><Icon name="lightbulb" /> {t('guide.title')}</button>}
        </Show>
      </div>
    </div>
  );
}
