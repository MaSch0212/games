import { render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { Progress } from './Progress';
import { Badges, Stars, TierBars } from './Signs';

test('the difficulty has a name and as many lit bars', () => {
  const { container } = render(() => <TierBars tier={3} name="Hard" />);
  expect(screen.getByRole('img', { name: 'Hard' })).toBeTruthy();
  expect(container.querySelectorAll('.ui-on')).toHaveLength(3);
});

test('stars tell their number, and a tip that helped', () => {
  render(() => <><Stars n={2} /><Stars n={3} tip /></>);
  expect(screen.getByRole('img', { name: '2 of 3 stars' }).querySelectorAll('.ui-on')).toHaveLength(2);
  expect(screen.getByRole('img', { name: '3 of 3 stars, with a tip' })).toBeTruthy();
});

test('the second badge lies on the first', () => {
  const { container } = render(() => <Badges first="Flawless" second="Optimal" />);
  expect(screen.getAllByRole('img').map((e) => e.getAttribute('aria-label'))).toEqual(['Flawless', 'Optimal']);
  expect(container.querySelector('.ui-badges')).toBeTruthy();
});
test('no badge, nothing', () => {
  const { container } = render(() => <Badges />);
  expect(container.innerHTML).toBe('');
});

test('progress is told', () => {
  render(() => <Progress value={59} max={710} label="Levels solved" />);
  const p = screen.getByRole('progressbar', { name: 'Levels solved' });
  expect([p.getAttribute('aria-valuenow'), p.getAttribute('aria-valuemax')]).toEqual(['59', '710']);
});
