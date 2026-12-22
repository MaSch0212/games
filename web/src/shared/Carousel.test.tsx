import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { Carousel } from './Carousel';

const slides = [
  { section: 'Basics', body: () => <p>one</p> },
  { section: 'Basics', body: () => <p>two</p> },
  { section: 'Stones', body: () => <p>stones</p> },
];
/** The card shown (all cards are laid out, so the dialog keeps the tallest one's height; the others are hidden). */
const shown = () => document.querySelector('.carousel-slide.active')?.textContent;

test('shows one card at a time: Next and Back turn them, a bookmark jumps to its topic, the last card closes', () => {
  const done = vi.fn();
  render(() => <Carousel slides={slides} doneLabel="Let's go" onDone={done} />);
  expect(shown()).toBe('one');
  expect(document.querySelectorAll('.carousel-slide[aria-hidden="true"]').length).toBe(2);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(shown()).toBe('two');
  expect(screen.getByRole('button', { name: 'Basics' }).getAttribute('aria-current')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(shown()).toBe('one');
  fireEvent.click(screen.getByRole('button', { name: 'Stones' }));
  expect(shown()).toBe('stones');
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  fireEvent.keyDown(document.querySelector('.carousel-slide.active')!, { key: 'ArrowLeft' });
  expect(shown()).toBe('two');
  fireEvent.click(screen.getByRole('button', { name: 'Stones' }));
  fireEvent.click(screen.getByRole('button', { name: "Let's go" }));
  expect(done).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull(); // a first tutorial: no ×
});

test('a card with steps: Next and Back go through them before the card turns, a bookmark starts at the first', () => {
  const done = vi.fn();
  const cards = [
    { section: 'A', steps: 2, body: (_: () => boolean, step: () => number) => <p>a{step()}</p> },
    { section: 'B', steps: 3, body: (_: () => boolean, step: () => number) => <p>b{step()}</p> },
  ];
  render(() => <Carousel slides={cards} doneLabel="Go" onDone={done} />);
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' })), back = () => fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(shown()).toBe('a0');
  expect((screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
  next(); expect(shown()).toBe('a1');
  next(); expect(shown()).toBe('b0');
  // (a card not shown stands at its first step)
  expect(document.querySelector('.carousel-slide[aria-hidden="true"]')?.textContent).toBe('a0');
  back(); expect(shown()).toBe('a1'); // back from a card's first step: the one before, at its last
  next(); next(); next();
  expect(shown()).toBe('b2');
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull(); // the last step of the last card closes
  fireEvent.click(screen.getByRole('button', { name: 'A' }));
  expect(shown()).toBe('a0');
  fireEvent.keyDown(document.querySelector('.carousel-slide.active')!, { key: 'ArrowRight' });
  expect(shown()).toBe('a1');
  fireEvent.click(screen.getByRole('button', { name: 'B' }));
  next(); next();
  fireEvent.click(screen.getByRole('button', { name: 'Go' }));
  expect(done).toHaveBeenCalledOnce();
});

test('a card knows whether it is the one shown', () => {
  const seen: boolean[] = [];
  render(() => <Carousel slides={[{ section: 'A', body: () => <p>a</p> }, { section: 'A', body: (active) => <p>{(seen.push(active()), 'b')}</p> }]} doneLabel="Go" onDone={() => {}} />);
  expect(seen).toEqual([false]);
});

test('opened from Help, an × closes it from any card', () => {
  const close = vi.fn();
  render(() => <Carousel slides={slides} doneLabel="Close" onDone={() => {}} onClose={close} />);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
  expect(close).toHaveBeenCalledOnce();
});

test('a single card: no bookmarks, no Back or Next, only the button that closes it', () => {
  render(() => <Carousel slides={[slides[2]]} doneLabel="Got it" onDone={() => {}} />);
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy();
});
