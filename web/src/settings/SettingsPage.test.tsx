import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { save } from '../crates/state/save';
import { setVolume } from '../shared/audio';
import { previewHoliday } from '../shared/holiday';
import { clicksSwapped, colourShapes, dpadShown, leftHanded, setClicksSwapped, setColourShapes, setDpadShown, setLeftHanded, setTouchSwitch, touchSwitch } from '../shared/prefs';
import { addTime } from '../shared/playtime';
import { QuestionHost } from '../shared/ui/Question';

const setLang = vi.fn();
vi.mock('../shared/i18n', async (actual) => ({ ...(await actual<typeof import('../shared/i18n')>()), setLang: (code: string | null) => setLang(code) }));
const { SettingsPage } = await import('./SettingsPage');

type Server = { providers?: string[]; identities?: object[]; username?: string; admin?: boolean; stats?: () => Response };
const GOOGLE = { provider: 'google', name: 'Ann Real', email: 'ann@example.com' }, GITHUB = { provider: 'github', name: 'ann', email: '' };
const LIST = ['crates', 'bubbles', 'hive'].map((id) => ({ id, title: id[0].toUpperCase() + id.slice(1), path: `/${id}`, icon: 'package' }));
/** `identities`: signed in with these. Returns what was posted. */
async function serve(s: Server) {
  const posted: [string, unknown][] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') posted.push([url, JSON.parse(String(init.body))]);
    if (url === '/games.json') return Response.json(LIST);
    if (url === '/api/auth/providers') return Response.json({ providers: s.providers ?? ['google', 'github'] });
    if (url === '/api/account') return s.identities ? Response.json({ identities: s.identities, username: s.username ?? '', admin: s.admin }) : new Response('{}', { status: 401 });
    if (url === '/api/account/username') return Response.json({ username: JSON.parse(String(init!.body)).username });
    if (url.startsWith('/api/account/stats')) return s.stats?.() ?? new Response('{}', { status: 500 });
    return new Response('{}');
  }));
  await account.refreshAccount();
  return posted;
}
beforeEach(async () => {
  setLang.mockClear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Element.prototype.scrollTo = vi.fn() as never;
  await serve({ providers: [] });
});

const open = (address = '/settings', props: Parameters<typeof SettingsPage>[0] = {}) => {
  window.history.replaceState(null, '', address);
  return render(() => <Router root={(p) => <>{p.children}<QuestionHost /></>}><Route path="*" component={() => <SettingsPage {...props} />} /></Router>);
};
const names = (role: string) => screen.getAllByRole(role).map((x) => x.textContent?.trim());
const group = (name: string) => within(screen.getByRole('radiogroup', { name }));

test('four tabs; without signing in on this server there is no account', async () => {
  const page = open();
  expect(names('tab')).toEqual(['General', 'Pim', 'Statistics']);
  page.unmount();
  await serve({});
  open();
  expect(names('tab')).toEqual(['General', 'Pim', 'Account', 'Statistics']);
  fireEvent.click(screen.getByRole('tab', { name: 'Pim' }));
  await screen.findByRole('heading', { name: 'This is Pim' });
  expect(location.hash).toBe('#pim');
});

test.each(['#stats', '#account', '#toString'])('an address with a tab that is not there (%s) opens the first', (hash) => {
  open(`/settings${hash}`);
  expect(screen.getByRole('tab', { name: 'General' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('heading', { name: 'Sound' })).toBeTruthy();
});

test('sound effects and music can be muted and their volume set', () => {
  open();
  const sfxVolume = screen.getByRole('slider', { name: 'Volume: Sound effects' }) as HTMLInputElement;
  const musicVolume = screen.getByRole('slider', { name: 'Volume: Music' }) as HTMLInputElement;
  expect([sfxVolume.value, musicVolume.value]).toEqual(['50', '25']);
  fireEvent.click(screen.getByRole('button', { name: 'Mute: Music' }));
  expect(JSON.parse(localStorage.getItem('games.audio')!).music).toEqual({ on: false, volume: 0.25 });
  fireEvent.input(musicVolume, { target: { value: '40' } }); // raising it turns it on again
  expect(JSON.parse(localStorage.getItem('games.audio')!).music).toEqual({ on: true, volume: 0.4 });
  expect(screen.getByRole('button', { name: 'Mute: Music' })).toBeTruthy();
  setVolume('music', 0.25);
});

test('the hand, also by the arrow keys', () => {
  open();
  const hand = group('The hand you play with');
  expect(hand.getByRole('radio', { name: 'Right' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(hand.getByRole('radio', { name: 'Left' }));
  expect(leftHanded()).toBe(true);
  hand.getByRole('radio', { name: 'Left' }).focus();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
  expect(leftHanded()).toBe(false);
  expect(document.activeElement).toBe(hand.getByRole('radio', { name: 'Right' }));
  setLeftHanded(false);
});

test('what only one game has is in a card for that game: Crates\' arrow buttons, Hive\'s mouse buttons and its switch', () => {
  open();
  const section = within(screen.getByRole('region', { name: 'Game settings' }));
  const card = (name: string) => within(section.getByRole('heading', { name }).closest<HTMLElement>('.set-card')!);
  const crates = card('Crates'), hive = card('Hive');
  fireEvent.click(crates.getByRole('switch', { name: 'Arrow buttons' }));
  expect(dpadShown()).toBe(true);
  hive.getByText('Now: left click for honey, right click for empty.');
  fireEvent.click(hive.getByRole('switch', { name: 'Swap mouse buttons' }));
  expect(clicksSwapped()).toBe(true);
  hive.getByText('Now: left click for empty, right click for honey.');
  expect(JSON.parse(localStorage.getItem('games.crates.prefs')!)).toMatchObject({ dpad: true, swapClicks: true });
  const finger = hive.getByRole('switch', { name: 'Switch for your finger' });
  expect(finger.getAttribute('aria-checked')).toBe('true'); // on until it is turned off
  fireEvent.click(finger);
  expect(touchSwitch()).toBe(false);
  setDpadShown(false); setClicksSwapped(false); setTouchSwitch(true);
});

test('the shapes on colours are off until they are turned on, and are kept', () => {
  open();
  const shapes = screen.getByRole('switch', { name: 'Shapes on colours' });
  expect([shapes.getAttribute('aria-checked'), colourShapes()]).toEqual(['false', false]);
  fireEvent.click(shapes);
  expect([shapes.getAttribute('aria-checked'), colourShapes()]).toEqual(['true', true]);
  expect(JSON.parse(localStorage.getItem('games.crates.prefs')!).shapes).toBe(true);
  setColourShapes(false);
});

test('the look follows the device until one is chosen, and changes at once', () => {
  open();
  const look = group('Look');
  expect(look.getAllByRole('radio').map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([['Device', 'true'], ['Light', 'false'], ['Dark', 'false']]);
  fireEvent.click(look.getByRole('radio', { name: 'Light' }));
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('games.theme')).toBe('light');
  fireEvent.click(look.getByRole('radio', { name: 'Device' }));
  expect(localStorage.getItem('games.theme')).toBeNull();
  expect(document.documentElement.dataset.theme).toBe('dark'); // jsdom's device has no light setting
});

test('the holiday decorations can be switched off and on', () => {
  open();
  const toggle = screen.getByRole('switch', { name: 'Holiday decorations' });
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(toggle);
  expect(localStorage.getItem('games.holidays')).toBe('off');
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(toggle);
  expect(localStorage.getItem('games.holidays')).toBeNull();
});

test('in testing mode a holiday can be picked to see its decorations; back to the real date after', async () => {
  const { setTesting } = await import('../crates/state/testing');
  const { holiday } = await import('../shared/holiday');
  open();
  expect(screen.queryByRole('combobox', { name: 'Show the decorations of' })).toBeNull();
  setTesting(true);
  const pick = await screen.findByRole('combobox', { name: 'Show the decorations of' }) as HTMLSelectElement;
  fireEvent.change(pick, { target: { value: 'halloween' } });
  expect(holiday()).toBe('halloween');
  fireEvent.change(pick, { target: { value: 'christmaseve' } });
  expect(holiday()).toBe('christmas');
  expect(document.documentElement.classList.contains('christmas-days')).toBe(true);
  fireEvent.change(pick, { target: { value: '' } });
  expect(localStorage.getItem('games.clockShift')).toBeNull();
  setTesting(false);
});

test('the language changes at once; one that is chosen already does nothing', async () => {
  open();
  const language = group('Language');
  expect(language.getAllByRole('radio').map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([['Device', 'true'], ['English', 'false'], ['Deutsch', 'false']]);
  fireEvent.click(language.getByRole('radio', { name: 'Deutsch' }));
  await vi.waitFor(() => expect(setLang).toHaveBeenCalledWith('de'));
  fireEvent.click(language.getByRole('radio', { name: 'Device' }));
  expect(setLang).toHaveBeenCalledTimes(1);
});

test('over a run that is not saved, the language and signing in ask first', async () => {
  await serve({});
  open('/bubbles/rush', { over: () => {}, unsaved: () => true });
  fireEvent.click(group('Language').getByRole('radio', { name: 'Deutsch' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Keep playing' }));
  await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(setLang).not.toHaveBeenCalled();
  fireEvent.click(group('Language').getByRole('radio', { name: 'Deutsch' }));
  fireEvent.click(await screen.findByRole('button', { name: 'End the run' }));
  await vi.waitFor(() => expect(setLang).toHaveBeenCalledWith('de'));
  fireEvent.click(screen.getByRole('tab', { name: 'Account' }));
  expect(fireEvent.click(screen.getByRole('link', { name: 'Continue with Google' }))).toBe(false); // it does not leave by itself
  fireEvent.click(await screen.findByRole('button', { name: 'Keep playing' }));
});

test('over an editor its own question is asked instead', async () => {
  const sure = vi.fn(async () => false);
  open('/crates/editor', { over: () => {}, sure });
  fireEvent.click(group('Language').getByRole('radio', { name: 'Deutsch' }));
  await vi.waitFor(() => expect(sure).toHaveBeenCalledOnce());
  expect([setLang.mock.calls.length, screen.queryByRole('alertdialog')]).toEqual([0, null]);
});

test('Pim wears what is picked; an outfit not won yet tells only its holiday', () => {
  save.markSeen(['outfit-santa']);
  open('/settings#pim');
  const all = group('Wardrobe'), santa = all.getByRole('radio', { name: 'Santa hat' });
  expect(screen.getByText('1 of 7')).toBeTruthy();
  const locked = all.getByRole('radio', { name: 'Not yet: win a level on Easter' }) as HTMLButtonElement;
  expect(locked.disabled).toBe(true);
  expect(locked.textContent).not.toContain('Bunny');
  expect(all.getByRole('radio', { name: 'On holidays' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(santa);
  expect(localStorage.getItem('games.crates.outfit')).toBe('santa');
  expect(screen.getByRole('img', { name: 'Pim wears: Santa hat' }).dataset.motion).toBe('hop');
  santa.focus();
  fireEvent.keyDown(santa, { key: 'ArrowRight' }); // past the locked ones, round to the first
  expect(localStorage.getItem('games.crates.outfit')).toBeNull();
});

test('on a holiday a line says until when, and whether its outfit is there', () => {
  previewHoliday('christmaseve');
  const page = open('/settings#pim');
  expect(screen.getByText('Christmas is on')).toBeTruthy();
  expect(screen.getByText(/^Until .*December.* Its outfit is yours already/)).toBeTruthy(); // from the test before
  page.unmount();
  previewHoliday('aprilfools');
  open('/settings#pim');
  expect(screen.getByText(/^Only today.* Win a level and its outfit is yours/)).toBeTruthy();
  previewHoliday(null);
});

test('signed out, the account offers the sign-ins, which come back to it', async () => {
  await serve({});
  open('/settings#account');
  expect(screen.getByRole('heading', { name: 'Play on all your devices' })).toBeTruthy();
  const google = screen.getByRole('link', { name: 'Continue with Google' });
  expect(google.getAttribute('href')).toBe(`/api/auth/google/login?return=${encodeURIComponent('/settings#account')}`);
  expect(google.getAttribute('rel')).toContain('external');
});

test('coming back from a provider, the page says how it went until that is closed', async () => {
  await serve({});
  open('/settings?signin=failed#account');
  expect(screen.getByText(/Signing in did not work/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await vi.waitFor(() => expect(screen.queryByText(/Signing in did not work/)).toBeNull());
  expect(location.search + location.hash).toBe('#account');
});

test('without a username one is chosen in the card, changed with the pencil and removed again', async () => {
  const posted = await serve({ identities: [GOOGLE] });
  open('/settings#account');
  expect(screen.getByRole('heading', { name: 'No username yet' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Choose a username' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Username'));
  fireEvent.click(screen.getByRole('button', { name: 'Close, stay without a username' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose a username' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose a username' }));
  fireEvent.input(screen.getByLabelText('Username'), { target: { value: 'Robin' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByRole('heading', { name: 'Robin' });
  expect(screen.queryByLabelText('Username')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Change your username' }));
  expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('Robin');
  fireEvent.click(screen.getByRole('button', { name: 'Remove my username' }));
  await screen.findByRole('heading', { name: 'No username yet' });
  expect(posted).toEqual([['/api/account/username', { username: 'Robin' }], ['/api/account/username', { username: '' }]]);
});

test('the line about syncing', async () => {
  await serve({ identities: [GOOGLE], username: 'Robin' });
  open('/settings#account');
  for (const [state, words] of [[{ status: 'ok', at: Date.now() }, 'Synced just now'], [{ status: 'syncing' }, 'Syncing…'], [{ status: 'offline' }, /^Offline/], [{ status: 'error' }, /^Could not sync/], [{ status: 'idle' }, 'Not synced yet']] as const) {
    account.setSync(state);
    expect(screen.getByText(words)).toBeTruthy();
  }
});

test('Remove is there while more than one sign-in is; others can be linked', async () => {
  const posted = await serve({ providers: ['google', 'github', 'apple'], identities: [GITHUB, GOOGLE], username: 'Robin' });
  open('/settings#account');
  expect(screen.getByRole('link', { name: 'Link Apple' }).getAttribute('href')).toContain('link=1');
  fireEvent.click(screen.getByRole('button', { name: 'Remove GitHub' }));
  await screen.findByRole('link', { name: 'Link GitHub' });
  expect(posted).toEqual([['/api/account/unlink', { provider: 'github' }]]);
  expect(screen.queryByRole('button', { name: 'Remove Google' })).toBeNull();
});

test('deleting the account asks once more', async () => {
  const posted = await serve({ identities: [GOOGLE], username: 'Robin' });
  open('/settings#account');
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Keep it' }));
  await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(posted).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
  await screen.findByRole('heading', { name: 'Play on all your devices' });
  expect(posted).toEqual([['/api/account/delete', {}]]);
});

const game = (id: string, more: object = {}) => ({ id, seconds: 0, days: 0, solved: 0, daily: 0, onTime: 0, flawless: 0, built: 0, shared: 0, ...more });
const STATS = {
  seconds: 7500, days: 3, first: '2026-12-01', streak: 1, bestStreak: 2, achievements: 0,
  recent: Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(i + 10)}`, seconds: i === 0 ? 1500 : 0 })),
  games: [game('crates', { seconds: 7500, days: 3, solved: 12, daily: 2, onTime: 1, flawless: 4 }), game('bubbles'), game('hive'), game('other')],
};

/** The levels card: each number by its name. */
const levels = () => Object.fromEntries([...screen.getByRole('heading', { name: 'Your levels' }).closest('section')!.querySelectorAll('dl > div')]
  .map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]));
const fortnight = Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${i + 10}`, seconds: i === 13 ? 600 : 0 }));
const BOTH = {
  ...STATS, seconds: 10000, days: 4,
  games: [
    game('crates', { seconds: 7500, days: 3, solved: 12, flawless: 4, daily: 2, onTime: 1, built: 3, shared: 1, streak: 2, bestStreak: 3, recent: fortnight }),
    game('bubbles', { streak: 0, bestStreak: 0, recent: fortnight }),
    game('hive', { seconds: 2500, days: 2, solved: 5, flawless: 1, daily: 3, onTime: 2, built: 1, shared: 1, streak: 1, bestStreak: 1, recent: fortnight }),
    game('other'),
  ],
};
const signedInWith = async (stats: object) => { await serve({ identities: [GOOGLE], stats: () => Response.json(stats) }); };
const tab = () => screen.getByRole('tab', { name: 'Statistics' }).getAttribute('aria-selected');
const picker = () => screen.getByRole('group', { name: 'Choose a game' }).querySelector('button')!;

test('signed in, the statistics come from the account and show all games, their levels added up', async () => {
  await serve({ identities: [GOOGLE], admin: true, stats: () => Response.json(BOTH) });
  open('/settings#statistics');
  await screen.findByRole('heading', { name: 'Time per game' });
  expect(picker().textContent).toContain('All games');
  expect(screen.getByText('1 day')).toBeTruthy();
  expect(levels()).toEqual({ 'Levels solved': '17', Flawless: '5', 'Daily challenges': '5', 'On their day': '3', 'Own levels': '4', Shared: '2' });
  expect(screen.getByRole('link', { name: /Statistics of all players/ }).getAttribute('href')).toBe('/admin/stats');
});

test('a game chosen in the picker has its own numbers and address; the tab stays marked', async () => {
  await signedInWith(BOTH);
  open('/settings#statistics');
  await screen.findByRole('heading', { name: 'Time per game' });
  fireEvent.click(picker());
  fireEvent.click(await screen.findByRole('button', { name: /^Crates, / }));
  expect(await screen.findByText('75% of all')).toBeTruthy();
  expect(window.location.hash).toBe('#statistics-crates');
  expect(tab()).toBe('true');
  expect(screen.getByText('2 h 05 min')).toBeTruthy();
  expect(screen.getByText('of 4 you played')).toBeTruthy();
  expect(screen.getByText('2 days')).toBeTruthy();
  expect(screen.getByText('best: 3')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'The last 14 days' })).toBeTruthy();
  expect(levels()['Levels solved']).toBe('12');
  expect(screen.queryByRole('heading', { name: 'Time per game' })).toBeNull();
});

test('a tap on a bar opens its game', async () => {
  await signedInWith(BOTH);
  open('/settings#statistics');
  fireEvent.click(await screen.findByRole('button', { name: 'Hive: 42 min' }));
  expect(await screen.findByText('25% of all')).toBeTruthy();
  expect(window.location.hash).toBe('#statistics-hive');
});

test('a tap on the bar of the other games opens the picker; the time elsewhere has no tap', async () => {
  const many = Array.from({ length: 24 }, (_, i) => game(`g${i}`, { seconds: 6000 - i, days: 1 }));
  await signedInWith({ ...STATS, games: [...many, game('other', { seconds: 60 })] });
  open('/settings#statistics');
  const more = await screen.findByRole('button', { name: /^19 more games:/ });
  expect(screen.getByText('Elsewhere in the app').closest('button')).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(more);
  expect(await screen.findByRole('dialog', { name: 'Choose a game' })).toBeTruthy();
});

test.each([[false, true], [true, false]])('a game never played says so (over a level: %s), with Play leading to it: %s', async (over, leads) => {
  await signedInWith(BOTH);
  open('/settings', over ? { over: () => {} } : {});
  fireEvent.click(screen.getByRole('tab', { name: 'Statistics' }));
  await screen.findByRole('heading', { name: 'Time per game' });
  fireEvent.click(picker());
  fireEvent.click(await screen.findByRole('button', { name: 'Bubbles' }));
  expect(await screen.findByText('Nothing played yet')).toBeTruthy();
  expect(window.location.hash).toBe(over ? '' : '#statistics-bubbles');
  expect(screen.queryByRole('link', { name: 'Play' })?.getAttribute('href')).toBe(leads ? '/bubbles' : undefined);
});

test('an older server: a game without days in a row and last days shows the rest', async () => {
  await signedInWith(STATS);
  open('/settings#statistics-crates');
  expect(await screen.findByText('100% of all')).toBeTruthy();
  expect(screen.queryByText('In a row')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'The last 14 days' })).toBeNull();
  expect(levels()['Levels solved']).toBe('12');
});

test('an address with a game that does not exist shows all games', async () => {
  await signedInWith(BOTH);
  open('/settings#statistics-nosuchgame');
  expect(await screen.findByRole('heading', { name: 'Time per game' })).toBeTruthy();
  expect(picker().textContent).toContain('All games');
  expect(tab()).toBe('true');
});

test('a tap on a column tells its day and time, the next one there hides it; Table lists the days', async () => {
  await serve({ identities: [GOOGLE], stats: () => Response.json(STATS) });
  const { container } = open('/settings#statistics');
  await screen.findByRole('heading', { name: 'The last 14 days' });
  const column = container.querySelector('.st-col')!, tip = () => container.querySelector('.st-tip')?.textContent;
  fireEvent.pointerDown(column);
  expect(tip()).toMatch(/December.*25 min/);
  expect(container.querySelector<HTMLElement>('.st-tip')!.style.left).not.toBe(''); // beside its column
  fireEvent.pointerLeave(container.querySelector('.st-columns')!); // the finger is gone
  expect(tip()).toBeTruthy();
  fireEvent.pointerDown(column);
  expect(tip()).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(within(screen.getByRole('rowheader', { name: /10/ }).closest('tr')!).getByRole('cell').textContent).toBe('25 min');
  fireEvent.click(screen.getByRole('button', { name: 'Chart' }));
  expect(container.querySelector('.st-col')).toBeTruthy();
});

test('numbers that cannot be fetched say so and are asked for again', async () => {
  let fails = true;
  await serve({ identities: [GOOGLE], stats: () => (fails ? new Response('{}', { status: 500 }) : Response.json(STATS)) });
  open('/settings#statistics');
  await screen.findByText('Your numbers can’t be shown.');
  fails = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Time per game' });
  expect(screen.queryByText('Your numbers can’t be shown.')).toBeNull();
});

test('signed out, the statistics are this device\'s and say so, without levels', async () => {
  const page = open('/settings#statistics');
  expect(await screen.findByText('Nothing played yet')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Play' }).getAttribute('href')).toBe('/');
  page.unmount();
  addTime('crates', 600);
  open('/settings#statistics');
  expect(await screen.findByText(/on this device in the last 40 days/)).toBeTruthy();
  expect(screen.queryByText(/Sign in to see/)).toBeNull(); // this server offers none
  expect(screen.queryByRole('heading', { name: 'Your levels' })).toBeNull();
  expect(screen.queryByRole('link', { name: /Statistics of all players/ })).toBeNull();
});
