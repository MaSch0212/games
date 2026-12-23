// What iOS needs from the page so that the installed app reaches under the status bar. Only a real iPhone shows it, so
// this guards what it depends on. See https://github.com/rexdotsh/ios-pwa-top-blur
import { expect, test } from 'vitest';
import html from '../index.html?raw';

const page = new DOMParser().parseFromString(html, 'text/html');
const meta = (name: string) => page.querySelector(`meta[name="${name}"]`)?.getAttribute('content');

test('the installed app is drawn under the status bar: otherwise iOS fills it with one colour', () => {
  expect(meta('apple-mobile-web-app-status-bar-style')).toBe('black-translucent');
  expect(meta('viewport')).toContain('viewport-fit=cover');
});

test('nothing lies over the top edge', () => {
  expect(page.body.firstElementChild?.id).toBe('app');
});
