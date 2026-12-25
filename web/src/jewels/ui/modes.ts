// Jewels' modes in the overview: Classic, Zen and Dig under Endless, Rush, Whirl and Lanterns under Challenges.
import { modeAsView } from '../../shared/hub/ModeView';
import { t } from '../arcade-strings';
import { CAUGHT, CLASSIC_SAFE, DEEP, DIG_MOVES, MOST, ROW_MOVES, TIME_JEWEL_MS } from '../core/arcade.js';
import { fmt } from '../i18n';
import { arcade, type Mode } from '../state/arcade';

const mode = (id: Mode, icon: string, tone: 'rush' | 'zen', icons: string[]) => {
  const sum = id === 'zen';
  return modeAsView({
    game: 'jewels', id, name: t(id), icon, tone, empty: t(sum ? 'zen.empty' : 'classic.empty'),
    rules: icons.map((icon, i) => ({ icon, title: t(`${id}.${i + 1}`), text: t(`${id}.${i + 1}.text`, { most: MOST, n: CLASSIC_SAFE, s: TIME_JEWEL_MS / 1000, caught: CAUGHT, moves: DIG_MOVES, row: ROW_MOVES, deep: DEEP }) })),
    label: t(sum ? 'yourPoints' : 'yourBest'),
    value: () => { const n = sum ? arcade.total(id) : arcade.best(id); return n || sum ? fmt(n) : '–'; },
    waiting: () => !!arcade.board(id),
    line: () => { const run = arcade.board(id); return run ? t(sum ? 'waitingZen' : 'waiting', { n: fmt(run.points) }) : t(`${id}.sub`); },
  });
};

export const classic = mode('classic', 'gem', 'zen', ['gem', 'trophy', 'eye']);
export const zen = mode('zen', 'orbit', 'zen', ['gem', 'orbit', 'cloud']);
export const dig = mode('dig', 'pickaxe', 'zen', ['pickaxe', 'chevron-down', 'chest']);
export const rush = mode('rush', 'zap', 'rush', ['clock', 'zap', 'gem']);
export const whirl = mode('whirl', 'rotate-cw', 'rush', ['rotate-cw', 'alert', 'eye']);
export const lanterns = mode('lanterns', 'lantern', 'rush', ['lantern', 'chevron-down', 'trophy']);
