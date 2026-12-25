import { render } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import css from '../../styles/tokens.css?raw';
import { contrast, cssVars } from '../../test/contrast';
import { HOLIDAYS, previewHoliday } from '../holiday';
import { HolidayEdge, HolidayFoot, HolidayTop, Snow } from './HolidayEdge';

const QUIET = ['aprilfools'];

test.each(HOLIDAYS.filter((h) => !QUIET.includes(h)))('%s lies on the edge, and only to look at', (h) => {
  const { container } = render(() => <HolidayEdge on={h} />);
  const el = container.querySelector('.ui-holiday-edge')!;
  expect(el.getAttribute('aria-hidden')).toBe('true');
  expect(el.querySelector('svg')).toBeTruthy();
});

test('nothing on April Fools’ Day, and nothing without a holiday', () => {
  expect(render(() => <HolidayEdge on="aprilfools" />).container.innerHTML).toBe('');
  expect(render(() => <HolidayEdge on={null} />).container.innerHTML).toBe('');
});

test('two edges on one page do not share their patterns’ names', () => {
  const { container } = render(() => <><HolidayEdge on="christmas" /><HolidayEdge on="christmas" /></>);
  const ids = [...container.querySelectorAll('pattern')].map((p) => p.id);
  expect(ids.length).toBeGreaterThan(1);
  expect(new Set(ids).size).toBe(ids.length);
  for (const p of ids) expect(container.innerHTML).toContain(`url(#${p})`);
});

test('the lights hang along the top at Christmas only', () => {
  expect(render(() => <HolidayTop on="christmas" />).container.querySelector('svg')).toBeTruthy();
  expect(render(() => <HolidayTop on="easter" />).container.innerHTML).toBe('');
});

test('at Easter three tufts stand along the edge, nothing that repeats and is cut off', () => {
  const { container } = render(() => <HolidayEdge on="easter" />);
  expect(container.querySelector('pattern')).toBeNull();
  expect([...container.querySelectorAll('svg svg')].map((t) => t.getAttribute('x'))).toEqual(['5%', '44%', '76%']);
});

test('something lies on the tabs at Easter and Halloween only', () => {
  const foot = (h: (typeof HOLIDAYS)[number]) => render(() => <HolidayFoot on={h} />).container.querySelector('.ui-holiday-foot');
  expect(HOLIDAYS.filter((h) => foot(h)?.getAttribute('aria-hidden') === 'true').sort()).toEqual(['easter', 'halloween']);
});

test.each(HOLIDAYS)('the card and the board of %s can be read', (h) => {
  const v = cssVars(css, `[data-holiday="${h}"]`);
  const ink = cssVars(css, ':root')['--ui-holiday-ink'];
  for (const c of ['--ui-holiday-top', '--ui-holiday-bottom', '--ui-holiday-board-top', '--ui-holiday-board-bottom']) {
    expect(contrast(ink, v[c])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(v['--ui-holiday-soft'], v[c])).toBeGreaterThanOrEqual(4.5);
  }
});

test('Snow lies there at Christmas and on no other holiday', () => {
  try {
    previewHoliday('christmas');
    expect(render(() => <Snow />).container.querySelector('.ui-holiday-snow')).toBeTruthy();
    previewHoliday('easter');
    expect(render(() => <Snow />).container.innerHTML).toBe('');
  } finally { previewHoliday(null); }
});
