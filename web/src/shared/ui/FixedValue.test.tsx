import { render } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { FitLine, fitScale, fitText, FixedValue } from './FixedValue';

test('a longer value gets smaller, never bigger', () => {
  expect(fitScale(60, 60)).toBe(1);
  expect(fitScale(60, 30)).toBe(1);
  expect(fitScale(60, 80)).toBeCloseTo(0.75);
  expect(fitScale(0, 80)).toBe(1); // not laid out yet
});

test('only the value is read out', () => {
  const { container } = render(() => <FixedValue value="1:23:45" usual="59:59" />);
  const usual = container.querySelector('[aria-hidden="true"]')!;
  expect(usual.textContent).toBe('59:59');
  usual.remove();
  expect(container.textContent).toBe('1:23:45');
});

test('a text gets smaller to fit, then takes two lines', () => {
  expect(fitText(100, 90, 18, 14)).toEqual({ px: 18, lines: 1 });
  expect(fitText(100, 120, 18, 14)).toEqual({ px: 15, lines: 1 });
  expect(fitText(100, 200, 18, 14)).toEqual({ px: 14, lines: 2 });
});

test('a name that must stay on one line is cut, and its title has all of it', () => {
  const { container } = render(() => <><FitLine text="CrateExpectations" least={13} cut /><FitLine text="Happy Advent!" /></>);
  const [name, title] = container.querySelectorAll<HTMLElement>('.ui-fit');
  expect([name.classList.contains('ui-fit-cut'), name.title, name.textContent]).toEqual([true, 'CrateExpectations', 'CrateExpectations']);
  expect([title.classList.contains('ui-fit-cut'), title.hasAttribute('title')]).toEqual([false, false]);
});
