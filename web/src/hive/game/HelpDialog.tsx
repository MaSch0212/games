// The help: the basics (on the first level, through Help, or from the menu) and a card for each clue the level has
// that the player has not met, one card at a time (shared/Carousel.tsx), each with a small scene and a line about it.
import { Carousel } from '../../shared/Carousel';
import { t } from '../i18n';
import { TutorialScene } from './TutorialScene';
import { CARDS } from './tutorial-scenes.js';

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** review: opened by the player (Help), so it has an × to close it from any card. */
export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; onClose: () => void }) {
  const h = props;
  const line = (f: string, k: number) => (f === 'basics' ? t(k ? 'tut.mistake' : 'tut.open') : t(`feat.${f}.text`));
  return (
    <div class="overlay">
      <div class="dialog hive-help">
        <h2>{h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={() => h.onClose()} onClose={h.review ? () => h.onClose() : undefined} slides={[
          ...(h.basics ? ['basics', 'count'] : []).concat(h.feats).flatMap((f) => (CARDS[f as keyof typeof CARDS] ?? []).map((scene, k) => ({
            section: f === 'basics' ? t('tut.basics') : t(`feat.${f}.title`),
            body: (active: () => boolean) => (<><TutorialScene id={scene} active={active} /><p>{scene === 'apart' ? '' : line(f, k)}</p></>),
          }))),
          ...(h.basics ? [{
            section: t('tut.controls'),
            body: () => (<><p>{touchScreen() ? t('tut.touch') : t('tut.mouse')}</p><p>{t('swiftHelp')}</p></>),
          }] : []),
        ]} />
      </div>
    </div>
  );
}
