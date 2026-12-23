import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HelpBook, type HelpGroup, HelpSwitch } from './HelpBook';
import { watchLayout } from './layout';

vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done')); // the help waits for the first start's dialogs

const how: HelpGroup = {
  id: 'how', label: 'How to play',
  topics: [
    { id: 'basics', label: 'Basics', cards: [{ body: () => <p>one</p> }, { body: () => <p>two</p> }] },
    { id: 'ice', label: 'Ice', cards: [{ scene: () => <i data-testid="scene" />, body: () => <p>ice</p> }] },
  ],
};
const tech: HelpGroup = {
  id: 'tech', label: 'Solving techniques', short: 'Techniques',
  topics: [
    { id: 't1', label: 'One clue', tier: 1, note: 'From Easy on', cards: [{ title: 'Full', steps: ['a1', 'a2'] }, { title: 'Need', steps: ['b1', 'b2', 'b3'] }] },
    { id: 't2', label: 'Shared caps', tier: 3, note: 'From Hard on', cards: [{ title: 'Two numbers', steps: ['c1'], about: () => <p>about it</p> }] },
  ],
};
const was = [innerWidth, innerHeight];
/** A phone, or a screen with room for the list beside the reader. */
const screenIs = (wide: boolean) => { Object.assign(window, wide ? { innerWidth: 1440, innerHeight: 900 } : { innerWidth: 390, innerHeight: 844 }); window.dispatchEvent(new Event('resize')); };
beforeEach(watchLayout);
afterEach(() => { Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); window.dispatchEvent(new Event('resize')); });
const title = () => document.querySelector('.ui-help-titles h2')?.textContent;
const over = () => document.querySelector('.ui-help-over')?.textContent;
const step = () => document.querySelector('.ui-help-steps li.on p')?.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('on a phone the help opens on its contents; a topic opens the reader, the way back leads to the list', () => {
  screenIs(false);
  const close = vi.fn();
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable doneLabel="Close" onClose={close} />);
  expect(screen.getByRole('heading', { name: 'Help' })).toBeTruthy();
  expect(document.querySelector('.ui-help-reader')).toBeNull(); // nothing plays behind the list
  expect(screen.getAllByRole('radio').map((x) => [x.textContent, x.getAttribute('aria-checked')])).toEqual([['How to play', 'true'], ['Solving techniques', 'false']]);
  expect(screen.getByRole('button', { name: /Basics/ }).textContent).toContain('2 cards');
  press('Ice');
  expect(document.querySelector('.ui-help-list')).toBeNull();
  expect([over(), title()]).toEqual(['How to play', 'Ice']);
  expect(screen.getByTestId('scene')).toBeTruthy();
  press('All topics');
  expect(document.querySelector('.ui-help-reader')).toBeNull();
  fireEvent.click(screen.getAllByRole('radio')[1]);
  expect(screen.getByRole('button', { name: /Shared caps/ }).textContent).toBe('2Shared capsFrom Hard on'); // its number, its name, where it starts
  press('Close');
  expect(close).toHaveBeenCalledOnce();
});

test('Next goes through a card\'s steps, then the topic\'s cards, then the next topic; Back the same way; the last step closes', () => {
  screenIs(false);
  const close = vi.fn();
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable start={{ topic: 't1' }} doneLabel="Got it" onClose={close} />);
  // (opened at a topic, as from a tip: straight in the reader)
  expect([over(), title(), step()]).toEqual(['One clue · 1 of 2', 'Full', 'a1']);
  expect((screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
  press('Next'); expect(step()).toBe('a2');
  press('Next'); expect([over(), title(), step()]).toEqual(['One clue · 2 of 2', 'Need', 'b1']);
  press('Back'); expect([title(), step()]).toEqual(['Full', 'a2']); // back from a card's first step: the one before, at its last
  press('Next'); press('Next'); press('Next');
  expect(step()).toBe('b3');
  expect(document.querySelector('.ui-help-next-is')?.textContent).toBe('Next: Shared caps');
  fireEvent.keyDown(document.querySelector('.ui-help-in')!, { key: 'ArrowRight' });
  expect([over(), title(), step()]).toEqual(['Shared caps', 'Two numbers', 'c1']);
  expect(screen.getByText('about it')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  // steps not reached yet are kept from a screen reader; the ones read are not
  fireEvent.keyDown(document.querySelector('.ui-help-in')!, { key: 'ArrowLeft' });
  expect([...document.querySelectorAll('.ui-help-steps li')].map((li) => [li.className, li.getAttribute('aria-hidden')])).toEqual([['done', null], ['done', null], ['on', null]]);
  press('Next'); press('Got it');
  expect(close).toHaveBeenCalledOnce();
  // the way back from the reader shows the half it was in
  press('All topics');
  expect(screen.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe('true');
});

test('a start names the card too, and Escape closes a help that can be closed', () => {
  screenIs(false);
  const close = vi.fn();
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable start={{ topic: 't1', card: 1 }} doneLabel="Got it" onClose={close} />);
  expect([title(), step()]).toEqual(['Need', 'b1']);
  fireEvent.keyDown(document.querySelector('.ui-help-in')!, { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
});

test('opened by itself: only its cards, counted in the head, no list; Skip leaves before the end', () => {
  screenIs(true);
  const done = vi.fn();
  render(() => <HelpBook title="Welcome!" groups={[how]} doneLabel={"Let's go"} onClose={done} />);
  expect(document.querySelector('.ui-help-list')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'All topics' })).toBeNull();
  expect([over(), title()]).toEqual(['Welcome! · 1 of 3', 'Basics']);
  expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy(); // the way out before the end
  // a tap beside it must not lose the cards
  fireEvent.click(document.querySelector('.ui-veil')!);
  expect(done).not.toHaveBeenCalled();
  press('Next'); press('Next');
  expect([over(), title()]).toEqual(['Welcome! · 3 of 3', 'Ice']);
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  press("Let's go");
  expect(done).toHaveBeenCalledOnce();
});

test('Escape skips a help that opened by itself, one held down does not, and the game behind hears neither', () => {
  const done = vi.fn(), game = vi.fn();
  window.addEventListener('keydown', game);
  render(() => <HelpBook title="Welcome!" groups={[how]} doneLabel="Go" onClose={done} />);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape', repeat: true });
  expect(done).not.toHaveBeenCalled();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
  expect([done.mock.calls.length, game.mock.calls.length]).toEqual([1, 0]);
  window.removeEventListener('keydown', game);
});

test('turned while the list is open, a phone keeps it; with more room the reader stands beside it', () => {
  screenIs(false);
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable doneLabel="Close" onClose={() => {}} />);
  expect(document.querySelector('.ui-help-reader')).toBeNull();
  screenIs(true);
  expect(document.querySelector('.ui-help-list')).toBeTruthy();
  expect(title()).toBe('Basics');
});

test('a switch on a card says its words once and turns over', () => {
  const change = vi.fn();
  render(() => <HelpSwitch label="Left-handed" on={false} onChange={change} />);
  fireEvent.click(screen.getByRole('switch', { name: 'Left-handed' }));
  expect(change).toHaveBeenCalledWith(true);
});

test('by itself with one card: no Back, no Skip, no count, and the help\'s name is not said twice', () => {
  screenIs(false);
  render(() => <HelpBook title="Ice" groups={[{ ...how, topics: [how.topics[1]] }]} doneLabel="Got it" onClose={() => {}} />);
  expect([over(), title()]).toEqual(['', 'Ice']);
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy();
});

test('with room beside the reader the list stays: the topic read is marked, its named cards are listed, ↑ ↓ change topic', () => {
  screenIs(true);
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable doneLabel="Close" onClose={() => {}} />);
  expect(document.querySelector('.ui-help-list')).toBeTruthy();
  expect([over(), title()]).toEqual(['How to play · 1 of 2', 'Basics']);
  expect(screen.queryByRole('button', { name: 'All topics' })).toBeNull();
  expect(screen.getByRole('button', { name: /Basics/ }).getAttribute('aria-current')).toBe('true');
  fireEvent.keyDown(document.querySelector('.ui-help-in')!, { key: 'ArrowDown' });
  expect(title()).toBe('Ice');
  // the other tab shows its first topic at once, with its examples under it
  fireEvent.click(screen.getByRole('radio', { name: 'Techniques' }));
  expect([title(), step()]).toEqual(['Full', 'a1']);
  expect([...document.querySelectorAll('.ui-help-sub')].map((b) => [b.textContent, b.getAttribute('aria-current')])).toEqual([['Full', 'true'], ['Need', null]]);
  press('Need');
  expect([over(), title(), step()]).toEqual(['One clue · 2 of 2', 'Need', 'b1']);
});

test('a swipe sideways turns the card, a scroll that drifts sideways does not', () => {
  screenIs(false);
  render(() => <HelpBook title="Welcome!" groups={[how]} doneLabel="Go" onClose={() => {}} />);
  const reader = document.querySelector('.ui-help-reader')!;
  const swipe = (dx: number, dy: number) => { fireEvent.pointerDown(reader, { clientX: 200, clientY: 300 }); fireEvent.pointerUp(reader, { clientX: 200 + dx, clientY: 300 + dy }); };
  swipe(-60, 80);
  expect(document.querySelector('.ui-help-text')?.textContent).toBe('one');
  swipe(-60, 10);
  expect(document.querySelector('.ui-help-text')?.textContent).toBe('two');
  swipe(60, -5);
  expect(document.querySelector('.ui-help-text')?.textContent).toBe('one');
});

test('the keyboard focus stays in the help: on Next or the last button while reading, in the list on what is around it', async () => {
  screenIs(false);
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable start={{ topic: 't2' }} doneLabel="Got it" onClose={() => {}} />);
  const focused = async () => { await Promise.resolve(); return document.activeElement; };
  expect((await focused())?.textContent).toBe('Got it');
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' }); // the last button is gone, Next is there
  expect((await focused())?.textContent).toBe('Next');
  press('Next');
  expect((await focused())?.textContent).toBe('Got it');
  press('All topics');
  expect(await focused()).toBe(document.querySelector('.ui-help-in'));
  fireEvent.click(screen.getByRole('button', { name: /One clue/ }));
  press('Next'); press('Next'); press('Next');
  expect((await focused())?.textContent).toBe('Next');
  press('Next'); // within a card, onto its last step
  expect(document.querySelector('.ui-help')!.contains(await focused())).toBe(true);
  expect(document.activeElement).not.toBe(document.querySelector('.ui-help-in'));
});

test('the step is counted beside the dots too, for a foot without room for them', () => {
  screenIs(true);
  render(() => <HelpBook title="Help" groups={[how, tech]} contents closable start={{ topic: 't1', card: 1 }} doneLabel="Got it" onClose={() => {}} />);
  const count = () => document.querySelector('.ui-help-count')?.textContent;
  expect(count()).toBe('1 / 3');
  press('Next');
  expect(count()).toBe('2 / 3');
  expect(document.querySelectorAll('.ui-help-dots i')).toHaveLength(3);
});
