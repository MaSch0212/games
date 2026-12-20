import { render } from '@solidjs/testing-library';
import { Router, Route } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import type { HolidayId } from '../../shared/holiday';
import type { HolidaySet } from '../state/holiday-levels';
import { HolidayBoard } from './HolidayBoard';

const set = (holiday: HolidayId, from: string): HolidaySet => ({
  holiday, year: 2026, from, to: from,
  levels: [1, 2, 3, 4].map((n) => ({
    id: `holiday-${holiday}-2026-${n}`, holiday, year: 2026, n, from, to: from, day: from, theme: 'ice',
    rows: ['#####', '#@$.#', '#####'], par: 1, score: 40, tier: n + 1, label: 'Medium', mech: [],
  })),
});

test('switching from one holiday to another draws the new one: its pieces and its four-piece layout', () => {
  const [s, setS] = createSignal(set('aprilfools', '2026-04-01'));
  render(() => (<Router><Route path="*" component={() => <HolidayBoard set={s()} today="2026-12-16" />} /></Router>));
  const board = () => document.querySelector('.hb-board')!;
  // a joke box is a box (rect), a heart a path
  const pieces = () => [...board().querySelectorAll('.hb-piece')].map((p) => (p.querySelector('rect') ? 'box' : 'heart'));
  expect(board().className).toContain('hb-few');
  expect(pieces()).toEqual(['box', 'box', 'box', 'box']);
  setS(set('valentine', '2026-02-14'));
  expect(board().classList.contains('hb-valentine')).toBe(true);
  expect(board().classList.contains('hb-aprilfools')).toBe(false);
  expect(board().classList.contains('hb-few')).toBe(true);
  expect(pieces()).toEqual(['heart', 'heart', 'heart', 'heart']);
});
