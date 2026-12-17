// /bubbles/zen and /bubbles/rush.
import { usePageClass } from '../../shared/page';
import { t } from '../i18n';
import { Arcade, type Mode } from './Arcade';

export function ArcadePage(props: { mode: Mode }) {
  usePageClass('game', `${t('title')} ${t(props.mode === 'rush' ? 'tabRush' : 'tabZen')}`);
  return <Arcade mode={props.mode} />;
}
export const ZenPage = () => <ArcadePage mode="zen" />;
export const RushPage = () => <ArcadePage mode="rush" />;
