import { render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { Choice } from './Choice';
import css from './choice.css?raw';

test('halves are of the same width: `all: unset` does not take it back', () => {
  expect(css.search(/^\.ui-choice-wide > \.ui-choice-one \{ flex: 1 1 0; \}/m)).toBeGreaterThan(css.indexOf('all: unset'));
});

test('many options stand in rows', () => {
  render(() => <Choice label="Outfit" wide columns={3} value="a" onChange={() => {}} options={[{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }]} />);
  const box = screen.getByRole('radiogroup');
  const rule = /^\.ui-choice-grid \{[^}]*display: grid/m;
  expect(css).toMatch(rule); // on the group itself, after `wide`, which would make it one row
  expect(css.search(rule)).toBeGreaterThan(css.indexOf('.ui-choice-wide {'));
  expect([box.classList.contains('ui-choice-grid'), box.style.getPropertyValue('--cols')]).toEqual([true, '3']);
});
