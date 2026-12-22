// The help (shared/HelpBook.tsx). Opened by the player (`review`: Help, in a level or from the menu) it is the whole
// of it: how to play (the basics, the controls, a topic per clue) and the solving techniques, as two tabs of one
// list; `at` opens it at a technique's example, as a tip's "How it works" does. Opened by itself (a first level, a
// level with a clue the player has not met) it holds only those cards and ends with "Got it".
import { HelpBook } from '../../shared/HelpBook';
import { t } from '../i18n';
import { howGroup, techGroup, techStart } from './help-topics';

export function HelpDialog(props: { basics: boolean; feats: string[]; review?: boolean; at?: { tech: string; variant?: string | null }; onClose: () => void }) {
  const h = props;
  return (
    <HelpBook
      class="hive-book"
      title={h.review ? t('help') : h.basics ? t('tut.title') : h.feats.length === 1 ? t('tut.new1') : t('tut.newN')}
      groups={h.review ? [howGroup(h.basics, h.feats), techGroup()] : [howGroup(h.basics, h.feats)]}
      contents={h.review}
      closable={h.review}
      start={h.at ? techStart(h.at.tech, h.at.variant) : undefined}
      doneLabel={t('gotIt')}
      onClose={() => h.onClose()}
    />
  );
}
