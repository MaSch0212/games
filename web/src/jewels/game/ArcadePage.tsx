// The modes' pages: /jewels/<mode>.
import { usePageClass } from '../../shared/page';
import { t as words } from '../arcade-strings';
import { t } from '../i18n';
import type { Mode } from '../state/arcade';
import { Arcade } from './Arcade';

const page = (mode: Mode) => () => { usePageClass('game', `${t('title')} ${words(mode)}`); return <Arcade mode={mode} />; };
export const ClassicPage = page('classic'), ZenPage = page('zen'), RushPage = page('rush'), WhirlPage = page('whirl'), LanternsPage = page('lanterns'), DigPage = page('dig');
