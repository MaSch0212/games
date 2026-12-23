import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BetaNotice, betaNoticeOpen, betaSeen } from './BetaNotice';
import { MuchNew } from './MuchNew';
import { SoundSetup, soundSetupOpen } from './SoundSetup';

beforeEach(() => localStorage.clear());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

test('the first start\'s dialogs and what a game opens come one after the other', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [{ id: 'hive', title: 'Hive', path: '/hive', beta: true }] })));
  window.history.replaceState(null, '', '/hive/daily');
  const stay = vi.fn();
  const [asked, setAsked] = createSignal(true);
  render(() => (
    <Router root={(props) => <>{props.children}<SoundSetup /><BetaNotice /></>}>
      <Route path="*" component={() => <Show when={asked()}><MuchNew much={{ what: '3 features', leave: () => {} }} onStay={() => { stay(); setAsked(false); }} /></Show>} />
    </Router>
  ));
  await new Promise((r) => setTimeout(r)); // the list of games is there
  expect(soundSetupOpen()).toBe(true);
  expect(screen.queryByRole('dialog', { name: 'Much is new here' })).toBeNull();
  expect(screen.queryByRole('dialog', { name: 'Hive is in beta' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  // the notice lies over the game's question: Escape is its own, and one held down does not go on to the question
  await screen.findByRole('dialog', { name: 'Hive is in beta' });
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(betaSeen()).toEqual(['hive']);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape', repeat: true });
  expect(screen.getByRole('dialog', { name: 'Much is new here' })).toBeTruthy();
  expect(stay).not.toHaveBeenCalled();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(stay).toHaveBeenCalledOnce();
});

const beta = () => render(() => <Router root={(props) => <>{props.children}<BetaNotice /></>}><Route path="*" component={() => null} /></Router>);

test('a games list that hangs holds nothing up for longer than two seconds', () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  beta();
  expect(betaNoticeOpen()).toBe(true);
  vi.advanceTimersByTime(2000);
  expect(betaNoticeOpen()).toBe(false);
});

test('the beta notice closes also when nothing can be stored', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [{ id: 'bubbles', title: 'Bubbles', path: '/bubbles', beta: true }] })));
  window.history.replaceState(null, '', '/bubbles');
  beta();
  await screen.findByRole('dialog', { name: 'Bubbles is in beta' });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByRole('dialog', { name: 'Bubbles is in beta' })).toBeNull();
  expect(betaNoticeOpen()).toBe(false);
});
