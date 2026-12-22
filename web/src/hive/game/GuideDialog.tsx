// The solving techniques a difficulty brings, shown by themselves on its first level (shared/HelpBook.tsx): only the
// techniques new to the player (`only`), their worked examples one after the other, under a heading that names the
// difficulty. It can be closed at any card (a difficulty can bring three techniques with seven examples). The whole
// guide is the second tab of the help (HelpDialog.tsx).
import { HelpBook } from '../../shared/HelpBook';
import { TIERS } from '../core/classify.js';
import { t } from '../i18n';
import { techGroup } from './help-topics';

export function GuideDialog(props: { only: string[]; tier: number; onClose: () => void }) {
  return (
    <HelpBook
      class="hive-book"
      title={t('guide.fresh', { tier: t('label.' + TIERS[props.tier - 1]) })}
      groups={[techGroup(props.only)]}
      closable
      doneLabel={t('gotIt')}
      onClose={() => props.onClose()}
    />
  );
}
