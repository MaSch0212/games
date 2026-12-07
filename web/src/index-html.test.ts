// What iOS needs from the page to not blur the top of the installed app. Only a real iPhone shows the blur, so this
// guards the two things it depends on. See https://github.com/rexdotsh/ios-pwa-top-blur
import { expect, test } from 'vitest';
import html from '../index.html?raw';

const page = new DOMParser().parseFromString(html, 'text/html');
const meta = (name: string) => page.querySelector(`meta[name="${name}"]`)?.getAttribute('content');

test('no translucent status bar: with it the blur stays whatever the page does', () => {
  expect(meta('apple-mobile-web-app-status-bar-style') ?? 'default').toBe('default');
});

test('an element covers the top edge, which iOS takes the status bar colour from', () => {
  expect(page.body.firstElementChild?.className).toBe('top-strip');
  expect(meta('viewport')).toContain('viewport-fit=cover');
});
