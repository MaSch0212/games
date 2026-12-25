// Zen, under Endless (#zen, its address from when it had a tab of its own): the points of all days, and the board that waits.
import { onMount } from 'solid-js';
import { modeAsView } from '../../shared/hub/ModeView';
import { arcade } from '../state/arcade';
import { zenFound } from '../state/zen-moved';
import { lang, rules, t } from './arcade-strings';

const fmt = (n: number) => n.toLocaleString(lang);

export const zen = modeAsView({
  game: 'bubbles', id: 'zen', name: t('zen'), icon: 'orbit', tone: 'zen', empty: t('zenEmpty'), rules: rules('zen', ['bubbles', 'orbit', 'cloud']),
  label: t('zenTotal'), value: () => fmt(arcade.zenTotal()), waiting: () => !!arcade.zenBoard(),
  line: () => { const b = arcade.zenBoard(); return b ? t('zenWaiting', { n: fmt(b.points) }) : t('zenLine'); },
}, () => onMount(zenFound));
