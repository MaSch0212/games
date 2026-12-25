import { tighten } from '../ui/FixedValue';
import { A, Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useCameFrom } from '../back';
import { watchLayout } from '../layout';
import { nameSize, PageFrame, type PageTab } from './PageFrame';

const was = [innerWidth, innerHeight];
const SIZE = { phone: [390, 844], tablet: [820, 1180], 'phone-side': [844, 390], 'tablet-side': [1180, 820], desktop: [1440, 900] } as const;
const show = (l: keyof typeof SIZE) => { Object.assign(window, { innerWidth: SIZE[l][0], innerHeight: SIZE[l][1] }); window.dispatchEvent(new Event('resize')); };
beforeEach(() => { watchLayout(); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); window.history.replaceState(null, '', '/hub'); });
afterEach(() => { Object.assign(window, { innerWidth: was[0], innerHeight: was[1] }); window.dispatchEvent(new Event('resize')); });

const TABS: PageTab[] = [{ id: 'levels', name: 'Levels', icon: 'layout-grid' }, { id: 'challenges', name: 'Chal\u00ADlenges', icon: 'trophy', dot: 'Today’s challenge is waiting' }];

function Count() { const [n, setN] = createSignal(0); return <button onClick={() => setN(n() + 1)}>count {n()}</button>; }
function Hub() {
  const [tab, setTab] = createSignal('levels');
  return (
    <PageFrame title="Crates" mark="Beta" back={{ href: '/', label: 'Games' }} tabs={TABS} tab={tab()} onTab={setTab}
      more={[{ icon: 'help', name: 'Help', onClick: help }, { icon: 'settings', name: 'Settings', href: '/settings' }]}>
      <Count /><p>{tab()}</p>
    </PageFrame>
  );
}
const help = vi.fn();
const open = async () => {
  render(() => (
    <Router>
      <Route path="/hub" component={Hub} />
      <Route path="/from" component={() => { document.title = 'Bubbles'; const s = useCameFrom(); return <A href="/hub" state={s()}>go</A>; }} />
      <Route path="*" component={() => <p>elsewhere</p>} />
    </Router>
  ));
};

test.each([['phone', 'bottom'], ['tablet', 'bottom'], ['phone-side', 'left'], ['tablet-side', 'bar'], ['desktop', 'bar']] as const)('in %s the tabs are at the %s', async (l, where) => {
  show(l);
  await open();
  expect((await screen.findByRole('tablist', { name: 'Crates' })).dataset.place).toBe(where);
});

test.each([['phone', 'bottom'], ['tablet', 'bottom'], ['phone-side', 'bar'], ['tablet-side', 'bar'], ['desktop', 'bar']] as const)('in %s a picker is at the %s, in place of the tabs', async (l, where) => {
  show(l);
  let made = 0;
  const Picker = () => { made++; return <button>Overall</button>; };
  render(() => <Router><Route path="*" component={() => <PageFrame title="Leaderboard" picker={<Picker />} tabs={TABS} tab="levels" onTab={() => {}}>page</PageFrame>} /></Router>);
  const button = await screen.findByRole('button', { name: 'Overall' });
  expect(button.closest<HTMLElement>('.ui-picks')!.dataset.place).toBe(where);
  expect(screen.queryByRole('tablist')).toBeNull();
  expect(screen.queryByRole('tabpanel')).toBeNull();
  // only what lies over the page's foot takes room from it; no rail on a phone on its side
  expect(!!document.querySelector('.ui-page-tabbed')).toBe(where === 'bottom');
  expect(made).toBe(1);
});

test('over a level an upright tablet has the picker in the dialog’s bar', async () => {
  show('tablet');
  render(() => <Router><Route path="*" component={() => <PageFrame title="Leaderboard" picker={<button>Overall</button>} over={() => {}}>page</PageFrame>} /></Router>);
  expect((await screen.findByRole('button', { name: 'Overall' })).closest<HTMLElement>('.ui-picks')!.dataset.place).toBe('bar');
  expect(document.querySelector('.ui-page-tabbed')).toBeNull();
});

test('without a picker there is no place for one', async () => {
  show('phone');
  await open();
  await screen.findByRole('tablist');
  expect(document.querySelector('.ui-picks')).toBeNull();
  expect(document.querySelector('.ui-page-tabbed')).toBeTruthy();
});

test('Back is there in every layout and leads to the parent', async () => {
  await open();
  for (const l of Object.keys(SIZE) as (keyof typeof SIZE)[]) {
    show(l);
    expect((await screen.findByRole('link', { name: 'Back: Games' })).getAttribute('href')).toBe('/');
  }
});

test('Back leads to the page it was opened from', async () => {
  window.history.replaceState(null, '', '/from');
  await open();
  fireEvent.click(await screen.findByRole('link', { name: 'go' }));
  fireEvent.click(await screen.findByRole('link', { name: 'Back: Bubbles' }));
  await expect.poll(() => location.pathname).toBe('/from');
});

test('the tabs: the open one, a dot that is told, and the arrow keys', async () => {
  await open();
  const levels = await screen.findByRole('tab', { name: 'Levels' });
  expect(levels.getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tabpanel', { name: 'Levels' })).toBeTruthy();
  fireEvent.keyDown(levels, { key: 'ArrowRight' });
  const challenges = screen.getByRole('tab', { name: 'Challenges, Today’s challenge is waiting' });
  expect(document.activeElement).toBe(challenges);
  expect(screen.getByText('challenges')).toBeTruthy();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
});

test('a tab stays the same button while its dot comes and goes: its highlight slides there, the focus stays', () => {
  show('phone');
  const [tab, setTab] = createSignal('levels');
  const [news, setNews] = createSignal(0); // the challenges are loaded once more when their tab opens
  const tabs = (): PageTab[] => { news(); return [TABS[0], { ...TABS[1], dot: tab() === 'challenges' ? undefined : TABS[1].dot }].map((x) => ({ ...x })); };
  render(() => <Router><Route path="*" component={() => <PageFrame title="Crates" tabs={tabs()} tab={tab()} onTab={setTab}>page</PageFrame>} /></Router>);
  const all = screen.getAllByRole('tab');
  all[1].focus();
  fireEvent.click(all[1]);
  setNews(1);
  expect(screen.getAllByRole('tab')).toEqual(all);
  expect(screen.getAllByRole('tab')[1]).toBe(all[1]);
  expect(document.activeElement).toBe(all[1]);
  expect([all[1].getAttribute('aria-selected'), all[1].querySelector('.ui-tab-dot')]).toEqual(['true', null]);
  setTab('levels');
  expect(all[1].querySelector('.ui-tab-dot')).toBeTruthy();
});

test('More opens a menu and closes after a choice', async () => {
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'More' }));
  expect(screen.getByRole('menuitem', { name: 'Settings' }).getAttribute('href')).toBe('/settings');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Help' }));
  expect(help).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('turning the device keeps what is in the page', async () => {
  show('phone');
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'count 0' }));
  show('phone-side');
  expect(screen.getByRole('button', { name: 'count 1' })).toBeTruthy();
});

test('a long name gets smaller, down to 11 px, and only then takes two lines', () => {
  expect(nameSize(80, 60)).toEqual({ px: 13, wrap: false });
  expect(nameSize(80, 86)).toEqual({ px: 13 * (80 / 86), wrap: false });
  expect(nameSize(80, 120)).toEqual({ px: 11, wrap: true });
});

test('a bar too short for its title gets tighter only as far as needed', () => {
  expect(tighten(() => true)).toBe(0);
  expect(tighten((level) => level >= 2)).toBe(2);
  expect(tighten(() => false)).toBe(3);
});

test('what is put beside the page is made once', async () => {
  let made = 0;
  const Next = () => { made++; return <i>next</i>; };
  render(() => <Router><Route path="*" component={() => <PageFrame title="Crates" aside={<Next />}>x</PageFrame>} /></Router>);
  expect((await screen.findByText('next')).closest('.ui-page-two')).toBeTruthy();
  expect(made).toBe(1);
});
