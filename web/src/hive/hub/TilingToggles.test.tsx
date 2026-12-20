import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { TilingToggles } from './TilingToggles';

test('a toggle switches its tiling; the last one on stays on', () => {
  const onChange = vi.fn();
  const { unmount } = render(() => <TilingToggles value={['hex', 'oct']} onChange={onChange} />);
  const blocks = screen.getByRole('checkbox', { name: 'Blocks' });
  expect(blocks.getAttribute('aria-checked')).toBe('false');
  expect(blocks.getAttribute('data-sfx')).toBe('toggle');
  fireEvent.click(blocks);
  expect(onChange).toHaveBeenLastCalledWith(['hex', 'oct', 'blocks']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Hexagons' }));
  expect(onChange).toHaveBeenLastCalledWith(['oct']);
  unmount();
  onChange.mockClear();
  render(() => <TilingToggles value={['oct']} onChange={onChange} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Octagons' }));
  expect(onChange).not.toHaveBeenCalled();
});
