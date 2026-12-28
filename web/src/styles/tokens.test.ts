import css from './tokens.css?raw';
import { expect, test } from 'vitest';
import { contrast, cssVars } from '../test/contrast';

const dark = cssVars(css, ':root'), light = cssVars(css, ':root[data-theme="light"]');

test('light changes only variables that dark has, and every colour that differs', () => {
  expect(Object.keys(light).filter((k) => !(k in dark))).toEqual([]);
  const same = ['--ui-alarm-bottom', '--ui-alarm-edge', '--ui-alarm-line', '--ui-alarm-top', '--ui-beta-bottom', '--ui-beta-top', '--ui-gold-edge', '--ui-gold-top', '--ui-holiday-glow', '--ui-holiday-ink', '--ui-knob-bottom', '--ui-knob-top', '--ui-medal-1-bottom', '--ui-medal-1-top', '--ui-medal-2-bottom', '--ui-medal-2-top', '--ui-medal-3-bottom', '--ui-medal-3-top', '--ui-medal-bronze-1', '--ui-medal-bronze-2', '--ui-medal-bronze-edge', '--ui-medal-bronze-ink', '--ui-medal-gold-1', '--ui-medal-gold-2', '--ui-medal-gold-edge', '--ui-medal-gold-ink', '--ui-medal-silver-1', '--ui-medal-silver-2', '--ui-medal-silver-edge', '--ui-medal-silver-ink', '--ui-on-accent', '--ui-on-danger', '--ui-on-medal', '--ui-red-bottom', '--ui-red-line', '--ui-red-top', '--ui-ring-bubbles', '--ui-ring-escape', '--ui-ring-hive', '--ui-ring-jewels', '--ui-ring-marbles', '--ui-star-line', '--ui-star-tip-line', '--ui-step-1-bottom', '--ui-step-1-ink', '--ui-step-1-top', '--ui-step-2-bottom', '--ui-step-2-ink', '--ui-step-2-top', '--ui-step-3-bottom', '--ui-step-3-ink', '--ui-step-3-top', '--ui-violet-bottom', '--ui-violet-edge', '--ui-violet-line', '--ui-violet-top'];
  expect(Object.keys(dark).filter((k) => /#|rgba/.test(dark[k]) && !(k in light)).sort()).toEqual(same);
});

const TEXT = ['--ui-text', '--ui-text-2', '--ui-muted', '--ui-accent-text', '--ui-ok-text', '--ui-info-text', '--ui-danger-text', '--ui-help-text', '--ui-range-text', '--ui-set-text'];
const ON = ['--ui-bg', '--ui-card-top', '--ui-card-bottom', '--ui-panel-top', '--ui-panel-bottom', '--ui-raised-top', '--ui-raised-bottom'];
for (const [name, set] of [['dark', dark], ['light', { ...dark, ...light }]] as const) {
  test.each(TEXT.flatMap((a) => ON.map((b) => [a, b])))(`${name}: %s can be read on %s`, (a, b) => {
    expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
  });
  test(`${name}: text on the pop-up of something earned and on the blue line`, () => {
    for (const top of ['--ui-pop-top', '--ui-pop-bottom']) for (const c of ['--ui-text', '--ui-text-2', '--ui-medal-bronze-text', '--ui-medal-silver-text', '--ui-medal-gold-text']) expect(contrast(set[c], set[top])).toBeGreaterThanOrEqual(4.5);
    for (const top of ['--ui-blue-top', '--ui-blue-bottom']) for (const c of ['--ui-text', '--ui-info-text']) expect(contrast(set[c], set[top])).toBeGreaterThanOrEqual(4.5);
  });
  test(`${name}: text on gold, red, green, the ribbon and the line about the connection`, () => {
    for (const [a, b] of [['--ui-on-accent', '--ui-gold-bottom'], ['--ui-on-danger', '--ui-red-top'], ['--ui-on-danger', '--ui-violet-bottom'], ['--ui-on-danger', '--ui-beta-top'], ['--ui-ok-text', '--ui-done-top'], ['--ui-ok-text', '--ui-done-bottom'], ['--ui-text-2', '--ui-done-bottom'], ['--ui-step-1-ink', '--ui-step-1-top'], ['--ui-step-2-ink', '--ui-step-2-top'], ['--ui-step-3-ink', '--ui-step-3-top'], ['--ui-note-text', '--ui-note-top'], ['--ui-note-text-2', '--ui-note-bottom'], ['--ui-on-danger', '--ui-alarm-top'], ['--ui-text', '--ui-bad-top'], ['--ui-text', '--ui-bad-bottom'], ['--ui-danger-text', '--ui-bad-top']]) {
      expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
    }
  });
  const PLACES = ['--ui-rush-top', '--ui-rush-mid', '--ui-rush-bottom', '--ui-zen-top', '--ui-zen-mid', '--ui-zen-bottom'];
  test.each(PLACES.flatMap((b) => ['--ui-text', '--ui-text-2', '--ui-accent-text', b.includes('rush') ? '--ui-danger-text' : '--ui-info-text'].map((a) => [a, b])))(`${name}: %s can be read on %s`, (a, b) => {
    expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
  });
  test(`${name}: Extreme and Unfair in the filter's list and on a card`, () => {
    for (const a of ['--ui-tier-extreme-text', '--ui-tier-unfair-text']) for (const b of ['--ui-card-top', '--ui-card-bottom', '--ui-panel-top', '--ui-panel-bottom']) expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
  });
  test(`${name}: a badge beside its count, on a card; the page's glows lie over its colour`, () => {
    for (const top of ['--ui-card-top', '--ui-card-bottom']) expect(contrast(set['--ui-badge-text'], set[top])).toBeGreaterThanOrEqual(4.5);
    expect(set['--ui-page']).toMatch(/var\(--ui-bg\)$/);
  });
  test(`${name}: the number on a medal`, () => {
    for (const n of [1, 2, 3]) expect(contrast(set['--ui-on-medal'], set[`--ui-medal-${n}-bottom`])).toBeGreaterThanOrEqual(4.5);
  });
}
