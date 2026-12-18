// The help: the basics (on the first level, through Help, or from the menu) and a card for each special bubble, one card
// at a time (shared/Carousel.tsx), each with a little scene that plays in a loop and a line about it.
import { Carousel } from '../../shared/Carousel';
import { leftHanded, setLeftHanded } from '../../sokoban/state/prefs';
import { t } from '../i18n';
import { TutorialScene } from './TutorialScene';
import { pagesOf } from './tutorial-scenes.js';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** review: opened by the player (Help, or the menu), so it has an × to close it from any card. */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; onClose: () => void }) {
  const h = props;
  return (
    <div class="overlay">
      <div class="dialog bubbles-help">
        <h2>{h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={() => h.onClose()} onClose={h.review ? () => h.onClose() : undefined} slides={[
          ...(h.basics ? (['match', 'drop', 'swap', 'bounce', 'tall', 'stars'] as const).map((s, i) => ({
            section: t('tut.basics'),
            body: (active: () => boolean) => (<><TutorialScene id={s} active={active} /><p>{t(`tut.${i + 1}`)}</p></>),
          })) : []),
          // a feature's card may take several pages (tutorial-scenes.js PAGES), each with its scene and line
          ...h.feats.flatMap((f) => pagesOf(f).map((p, k) => ({
            section: t(`feat.${f}.title`),
            body: (active: () => boolean) => (<><TutorialScene id={p} active={active} /><h3>{t(`feat.${f}.title`)}</h3><p>{t(k ? `page.${p}` : `feat.${f}.text`)}</p></>),
          }))),
          ...(h.basics ? [{
            section: t('tut.controls'),
            body: () => (
              <>
                <p>{touchScreen() ? t('touchHint') : t('hint')}</p>
                <label class="switch">
                  <input type="checkbox" role="switch" checked={leftHanded()} onChange={(e) => setLeftHanded(e.currentTarget.checked)} />
                  <span>{t('leftHanded')}</span>
                </label>
              </>
            ),
          }] : []),
        ]} />
      </div>
    </div>
  );
}
