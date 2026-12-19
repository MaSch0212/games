import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test } from 'vitest';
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
  localStorage.setItem('games.sokoban.v2', '{}');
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
  window.history.replaceState(null, '', '/sokoban/level/3');
  const level = render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
  level.unmount();

  window.history.replaceState(null, '', '/');
  render(() => <Router root={(p) => <>{p.children}<WhatsNew /></>}><Route path="*" component={() => null} /></Router>);
  screen.getByRole('dialog', { name: "What's new" });
  screen.getByRole('heading', { name: NEWS[0].title.en });
  fireEvent.click(screen.getByRole('button', { name: NEWS.length > 1 ? 'Next' : 'Got it' }));
  if (NEWS.length > 1) fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: "What's new" })).toBeNull();
  expect(unseenNews()).toEqual([]);
});
