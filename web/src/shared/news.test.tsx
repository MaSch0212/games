import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { markNewsSeen, NEWS, type News, unseenNews } from './news';
import { compareVersions } from './versions';

const item = (id: string): News => ({ id, after: '1.0.0', icon: 'sparkles', title: { en: id, de: id }, text: { en: 'text', de: 'Text' } });
const a = item('a'), b = item('b'), c = item('c');

beforeEach(() => localStorage.clear());

test('a new visitor sees none of the announcements there are now, but those that come later', () => {
  expect(unseenNews([b, a])).toEqual([]);
  expect(unseenNews([c, b, a]).map((n) => n.id)).toEqual(['c']);
});

test('a player who used the app before the news came gets every announcement', () => {
  localStorage.setItem('games.crates.v2', '{}');
  expect(unseenNews([b, a]).map((n) => n.id)).toEqual(['b', 'a']);
});

test('the first start\'s finished sound setup also counts as having used the app', () => {
  localStorage.setItem('games.soundSetup', 'done');
  expect(unseenNews([a])).toEqual([a]);
});

test('unseen announcements add up until they are seen, newest first', () => {
  localStorage.setItem('games.newsSeen', '[]');
  expect(unseenNews([a]).map((n) => n.id)).toEqual(['a']);
  expect(unseenNews([b, a]).map((n) => n.id)).toEqual(['b', 'a']);
  markNewsSeen(['b', 'a']);
  markNewsSeen(['a']);
  expect(JSON.parse(localStorage.getItem('games.newsSeen')!)).toEqual(['b', 'a']);
  expect(unseenNews([c, b, a]).map((n) => n.id)).toEqual(['c']);
});

test('an announcement for some players only: the others never get it, not later either', () => {
  localStorage.setItem('games.newsSeen', '[]');
  let mine = false;
  const d: News = { ...item('d'), when: () => mine };
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['a']);
  mine = true;
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['a']);
  // one it is for keeps it until it is seen
  localStorage.setItem('games.newsSeen', '[]');
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['d', 'a']);
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['d', 'a']);
});

test('one that waits is neither shown nor seen, and comes when it no longer does', () => {
  localStorage.setItem('games.newsSeen', '[]');
  let waits = true;
  const d: News = { ...item('d'), waits: () => waits };
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['a']);
  waits = false;
  expect(unseenNews([d, a]).map((n) => n.id)).toEqual(['d', 'a']);
});

test('the news of Hive made anew is for those who played Hive, and its box forgets the tutorials seen', async () => {
  const news = NEWS.find((n) => n.id === '2026-12-hive-anew')!;
  expect(news.when!()).toBe(false);
  localStorage.setItem('games.hive.v1', JSON.stringify({ best: {}, seen: [] }));
  expect(news.when!()).toBe(false);
  localStorage.setItem('games.hive.v1', JSON.stringify({ best: {}, seen: ['basic'] }));
  expect(news.when!()).toBe(true);
  localStorage.setItem('games.hive.v1', JSON.stringify({ assisted: { h1: 2 } }));
  expect(news.when!()).toBe(true);
  expect(news.option!.checked).toBe(true);
  for (const l of ['en', 'de'] as const) expect(news.option!.label[l] && news.option!.hint![l]).toBeTruthy();
  const { save } = await import('../hive/state/save');
  save.markSeen('basic');
  news.option!.apply();
  expect(save.seen('basic')).toBe(false);
  // the same news on another device of the account: what was seen since stays seen
  save.markSeen('basic');
  news.option!.apply();
  expect(save.seen('basic')).toBe(true);
});

test('the news that Bubbles and Hive are out of beta is for those who have played one of them', () => {
  const news = NEWS.find((n) => n.id === '2026-12-bubbles-hive-released')!;
  const played = (key: string, value: unknown) => {
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify(value));
    return news.when!();
  };
  localStorage.setItem('games.crates.v2', JSON.stringify({ best: { c1: 1 } }));
  expect(news.when!()).toBe(false);
  expect(played('games.bubbles.v2', { best: {}, seen: [] })).toBe(false);
  expect(played('games.bubbles.v2', { best: {}, seen: ['zen-moved'] })).toBe(false); // only its overview
  expect(played('games.bubbles.v2', { best: {}, seen: ['basics'] })).toBe(true);
  expect(played('games.bubbles.v2', { best: { b1: 900 } })).toBe(true);
  expect(played('games.bubbles.arcade.v1', { zen: { days: {}, best: 0, board: null }, rush: { days: {}, best: 0, board: null } })).toBe(false);
  expect(played('games.bubbles.arcade.v1', { rush: { days: { '2026-12-01': 5000 }, best: 5000, board: null } })).toBe(true);
  expect(played('games.hive.v1', { best: { h1: 0 } })).toBe(true);
  // the games' own announcements no longer speak of the beta
  for (const id of ['2026-12-bubbles', '2026-12-hive']) expect(JSON.stringify(NEWS.find((n) => n.id === id))).not.toMatch(/beta/i);
});

test('the news of Hive\'s new order is for those who have won a level that moved, and speaks of gaps only where there are some', async () => {
  const { LEVELS } = await import('../hive/levels');
  const news = NEWS.find((n) => n.id === '2026-12-hive-order')!;
  const won = (ids: string[], as = 'best') => localStorage.setItem('games.hive.v1', JSON.stringify({ [as]: Object.fromEntries(ids.map((id) => [id, 0])) }));
  const first = LEVELS.findIndex((l) => l.chapter === 'main'), ids = LEVELS.map((l) => l.id);
  const asked = () => [news.when!(), news.note!.when()];
  expect(asked()).toEqual([false, false]);
  won(ids.slice(0, first)); // the introduction only: nothing moved there
  expect(asked()).toEqual([false, false]);
  won(ids.slice(0, first + 12));
  expect(asked()).toEqual([true, false]);
  won([...ids.slice(0, first + 12), ids[first + 14]!], 'assisted');
  expect(asked()).toEqual([true, true]);
  won(ids);
  expect(asked()).toEqual([true, false]);
});

test('every announcement has a lasting id, a date and its words in both languages', () => {
  expect(new Set(NEWS.map((n) => n.id)).size).toBe(NEWS.length);
  for (const n of NEWS) {
    expect(n.after).toMatch(/^\d+\.\d+\.\d+$/);
    for (const l of ['en', 'de'] as const) {
      expect(n.title[l] && n.text[l]).toBeTruthy();
      if (n.points) expect(n.points[l].length).toBe(n.points.en.length);
      if (n.link) expect(n.link.label[l]).toBeTruthy();
    }
  }
  // newest first, none written for a version after the app's own
  expect(NEWS.map((n) => n.after)).toEqual([...NEWS.map((n) => n.after)].sort(compareVersions).reverse());
  for (const n of NEWS) expect(compareVersions(n.after, __APP_VERSION__)).toBeLessThanOrEqual(0);
});

test('the dialog shows on the home page after an update, not in a level, and does not come back once closed', async () => {
  // a returning player whose first start is long done (the sound setup reads it when its module loads: not before here)
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', '[]');
  const { WhatsNew } = await import('./WhatsNew');
  window.history.replaceState(null, '', '/crates/level/3');
  const level = render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
  level.unmount();

  window.history.replaceState(null, '', '/');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  screen.getByRole('dialog', { name: "What's new" });
  // (an announcement for some players only is not for this one, who has played no game)
  const mine = NEWS.filter((n) => !n.when && !n.waits?.());
  screen.getByRole('heading', { name: mine[0].title.en });
  expect(screen.queryByRole('heading', { name: NEWS.find((n) => n.when)!.title.en })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: mine.length > 1 ? 'Next' : 'Got it' }));
  if (mine.length > 1) fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
  expect(unseenNews()).toEqual([]);
});

test('what the server says while other announcements are open comes after them in the same dialog', async () => {
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', JSON.stringify(NEWS.filter((n) => !['2026-12-feedback', '2026-12-marbles'].includes(n.id)).map((n) => n.id)));
  const { WhatsNew } = await import('./WhatsNew');
  const { refreshFeedback } = await import('./feedback');
  const says = (enabled: boolean) => vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url === '/api/feedback' ? JSON.stringify({ enabled }) : 'null')));
  says(false);
  await refreshFeedback();
  window.history.replaceState(null, '', '/');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  const marbles = NEWS.find((n) => n.id === '2026-12-marbles')!.title.en;
  screen.getByRole('heading', { name: marbles });
  screen.getByRole('button', { name: 'Got it' });
  says(true);
  await refreshFeedback();
  screen.getByRole('heading', { name: marbles }); // the card being read stays
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('button', { name: 'Give feedback' });
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
  expect(unseenNews()).toEqual([]);
  says(false);
  await refreshFeedback();
  vi.unstubAllGlobals();
});

test('feedback is announced as soon as the server says that it takes some, and the button opens it', async () => {
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', JSON.stringify(NEWS.filter((n) => n.id !== '2026-12-feedback').map((n) => n.id)));
  const { WhatsNew } = await import('./WhatsNew');
  const { closeFeedback, feedbackOpen, refreshFeedback } = await import('./feedback');
  const says = async (enabled: boolean) => { vi.stubGlobal('fetch', vi.fn(async () => Response.json({ enabled }))); await refreshFeedback(); };
  window.history.replaceState(null, '', '/');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  expect(screen.queryByRole('dialog')).toBeNull();
  await says(true);
  fireEvent.click(await screen.findByRole('button', { name: 'Give feedback' }));
  expect(feedbackOpen()).toBe(true);
  expect(unseenNews()).toEqual([]);
  closeFeedback();
  await says(false);
  vi.unstubAllGlobals();
});

test('an announcement\'s choice is done when the dialog closes with its box ticked, and not when the player unticks it', async () => {
  const { WhatsNew } = await import('./WhatsNew');
  const { save } = await import('../hive/state/save');
  const open = () => {
    localStorage.setItem('games.soundSetup', 'done');
    localStorage.setItem('games.newsSeen', JSON.stringify(NEWS.filter((n) => !n.option).map((n) => n.id)));
    localStorage.setItem('games.hive.v1', JSON.stringify({ best: { h1: 0 } }));
    window.history.replaceState(null, '', '/hive');
    return render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  };
  const forget = vi.spyOn(save, 'forgetSeen');
  let view = open();
  const box = screen.getByRole('checkbox', { name: /Show me the tutorials again/ }) as HTMLInputElement;
  expect(box.checked).toBe(true);
  fireEvent.click(box);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(forget).not.toHaveBeenCalled();
  view.unmount();

  view = open();
  expect((screen.getByRole('checkbox', { name: /Show me the tutorials again/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(forget).toHaveBeenCalledOnce();
  expect(unseenNews()).toEqual([]);
  view.unmount();
});

test('the line about Zen is in the new look\'s card, for those who have played it before', async () => {
  const look = NEWS.find((n) => n.id === '2026-12-new-look')!;
  expect(look.note!.lead!.en).toBe('Zen has moved.');
  for (const n of NEWS) if (n.note) for (const l of ['en', 'de'] as const) expect(n.note.lead![l] && n.note.text[l]).toBeTruthy();
  const { WhatsNew } = await import('./WhatsNew');
  const { arcade } = await import('../bubbles/state/arcade');
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', JSON.stringify(NEWS.filter((n) => n !== look).map((n) => n.id)));
  window.history.replaceState(null, '', '/');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  // (every card is in the dialog twice, once unseen: it gives the dialog the height of the largest)
  const card = within(screen.getByRole('heading', { name: look.title.en }).closest<HTMLElement>('.news-card')!);
  expect(card.queryByText('Zen has moved.')).toBeNull();
  arcade.merge([{ game: 'bubbles', mode: 'zen', day: '2026-12-01', value: 500 }]); // from the account, a moment later
  card.getByText('Zen has moved.');
});

test('several announcements: Back, Next and the arrow keys turn the cards, the last one ends with Got it', async () => {
  const { NewsDialog } = await import('./WhatsNew');
  const close = vi.fn();
  render(() => <NewsDialog news={[c, b, a]} onClose={close} onGo={() => {}} />);
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
  const shown = () => [screen.getByRole('heading', { level: 3 }).textContent, document.querySelector('.news-at')?.textContent];
  expect(shown()).toEqual(['c', '1 of 3']);
  expect(button('Back').disabled).toBe(true);
  expect(document.activeElement).toBe(button('Next'));
  fireEvent.click(button('Next'));
  expect(shown()).toEqual(['b', '2 of 3']);
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' }); // no further
  expect(shown()).toEqual(['a', '3 of 3']);
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
  button('Back').focus();
  fireEvent.click(button('Back'));
  expect(shown()).toEqual(['c', '1 of 3']);
  expect(document.activeElement).toBe(button('Next')); // Back is off and would have lost it
  fireEvent.click(button('Next')); fireEvent.click(button('Next'));
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(button('Got it'));
  expect(close).toHaveBeenCalledOnce();
});

test('games\' covers stand in the picture\'s place, the last one in front', async () => {
  const { NewsDialog } = await import('./WhatsNew');
  render(() => <NewsDialog news={[{ ...item('d'), covers: ['hive', 'crates'] }]} onClose={() => {}} onGo={() => {}} />);
  expect([...document.querySelectorAll('.news-fan img')].map((e) => e.getAttribute('src'))).toEqual(['/covers/hive.webp', '/covers/crates.webp']);
  expect(document.querySelector('.news-plate')).toBeNull();
});

test('one announcement has only Got it, and its line for some players shows only for them', async () => {
  const { NewsDialog } = await import('./WhatsNew');
  let mine = true;
  const d: News = { ...item('d'), note: { lead: { en: 'Moved.', de: 'Umgezogen.' }, text: { en: 'Look there.', de: 'Schau dort.' }, when: () => mine } };
  const open = () => render(() => <NewsDialog news={[d]} onClose={() => {}} onGo={() => {}} />);
  const view = open();
  expect(screen.getAllByRole('button').map((e) => e.getAttribute('aria-label') ?? e.textContent)).toEqual(['Got it', 'Close']);
  expect(document.querySelector('.news-note')?.textContent).toBe('Moved. Look there.');
  view.unmount();
  mine = false;
  open();
  expect(document.querySelector('.news-note')).toBeNull();
});

test('at the first start the dialogs come one after the other: a beta game\'s notice before What\'s new, also while the games load', async () => {
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', '[]');
  let answer!: (r: Response) => void;
  vi.stubGlobal('fetch', vi.fn((url: string) => (url === '/games.json' ? new Promise<Response>((r) => { answer = r; }) : Promise.reject(new Error('offline')))));
  const { WhatsNew } = await import('./WhatsNew');
  const { BetaNotice } = await import('./BetaNotice');
  window.history.replaceState(null, '', '/bubbles');
  render(() => <Router root={(p) => <>{p.children}<BetaNotice /><WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  const names = () => screen.queryAllByRole('dialog').map((d) => d.classList.contains('whats-new') ? 'news' : 'beta');
  expect(names()).toEqual([]);
  answer(new Response(JSON.stringify([{ id: 'bubbles', title: 'Bubbles', path: '/bubbles', beta: true }])));
  await screen.findByRole('dialog');
  expect(names()).toEqual(['beta']);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(names()).toEqual(['news']);
  vi.unstubAllGlobals();
});

test('an announcement\'s button makes no second step to the view that is open already', async () => {
  const { WhatsNew } = await import('./WhatsNew');
  const mine = NEWS.find((n) => n.id === '2026-12-my-games')!;
  localStorage.setItem('games.soundSetup', 'done');
  localStorage.setItem('games.newsSeen', JSON.stringify(NEWS.filter((n) => n !== mine).map((n) => n.id)));
  window.history.replaceState({ _depth: 0 }, '', '/#edit');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  const push = vi.spyOn(window.history, 'pushState');
  fireEvent.click(screen.getByRole('button', { name: 'Choose your games' }));
  await Promise.resolve();
  expect(push).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
});

test('the news of the new sounds turns them on right there, and its sliders do not turn the cards', async () => {
  const { NewsDialog } = await import('./WhatsNew');
  const { audioPrefs, setOn } = await import('./audio');
  setOn('sfx', false); setOn('music', false);
  const news = NEWS.find((n) => n.id === '2026-12-new-sound')!;
  render(() => <NewsDialog news={[news, a]} onClose={() => {}} onGo={() => {}} />);
  expect(document.querySelectorAll('.sound-picture .ui-pim')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Turn on: Music' }));
  expect([audioPrefs().music.on, audioPrefs().sfx.on]).toEqual([true, false]);
  fireEvent.click(screen.getByRole('button', { name: 'Turn on: Sound effects' }));
  expect(audioPrefs().sfx.on).toBe(true);
  const slider = screen.getByRole('slider', { name: 'Volume: Music' });
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  const touch = (type: string, x: number) => slider.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 5 }), { pointerType: 'touch' }));
  touch('pointerdown', 200); touch('pointerup', 50);
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(news.title.en);
});
