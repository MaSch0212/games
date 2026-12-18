import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { Carousel } from './Carousel';

const slides = [
  { section: 'Basics', body: () => <p>one</p> },
  { section: 'Basics', body: () => <p>two</p> },
  { section: 'Stones', body: () => <p>stones</p> },
];

test('shows one card at a time: Next and Back turn them, a bookmark jumps to its topic, the last card closes', () => {
  const done = vi.fn();
  render(() => <Carousel slides={slides} doneLabel="Let's go" onDone={done} />);
  expect([screen.queryByText('one'), screen.queryByText('two')].map(Boolean)).toEqual([true, false]);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect([screen.queryByText('one'), screen.queryByText('two')].map(Boolean)).toEqual([false, true]);
  expect(screen.getByRole('button', { name: 'Basics' }).getAttribute('aria-current')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByText('one')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Stones' }));
  expect(screen.queryByText('stones')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  fireEvent.keyDown(screen.getByText('stones'), { key: 'ArrowLeft' });
  expect(screen.queryByText('two')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Stones' }));
  fireEvent.click(screen.getByRole('button', { name: "Let's go" }));
  expect(done).toHaveBeenCalledOnce();
});

test('a single card: no bookmarks, no Back or Next, only the button that closes it', () => {
  render(() => <Carousel slides={[slides[2]]} doneLabel="Got it" onDone={() => {}} />);
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy();
});
