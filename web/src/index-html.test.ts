// What iOS needs from the page so that the installed app reaches under the status bar. Only a real iPhone shows it, so
// this guards what it depends on. See https://github.com/rexdotsh/ios-pwa-top-blur
import { expect, test } from 'vitest';
import html from '../index.html?raw';
import base from './styles/base.css?raw';

const page = new DOMParser().parseFromString(html, 'text/html');
const meta = (name: string) => page.querySelector(`meta[name="${name}"]`)?.getAttribute('content');

test('the installed app is drawn under the status bar: otherwise iOS fills it with one colour', () => {
  expect(meta('apple-mobile-web-app-status-bar-style')).toBe('black-translucent');
  expect(meta('viewport')).toContain('viewport-fit=cover');
});

test('the glow behind the pages stands still when iOS bounces the page, and has no colour for the status bar to take', () => {
  const layer = base.match(/body::before \{([^}]*)\}/)![1];
  expect(layer).toContain('position: fixed');
  expect(layer).toContain('background-color: transparent');
  expect(base).not.toMatch(/background-attachment: fixed;/);
});

test('nothing lies over the top edge', () => {
  expect(page.body.firstElementChild?.id).toBe('app');
});

test.each([[true, 'ios'], [false, undefined], [undefined, undefined]])('opened from the home screen (%s): the page is as high as the screen, or iOS keeps the window one status bar too short', (standalone, app) => {
  // not by the media query display-mode: without a manifest (the dev server) iOS says it is a browser there
  const root = { dataset: {} as DOMStringMap };
  const fake = { documentElement: root, querySelector: () => ({ setAttribute() {} }) };
  new Function('document', 'navigator', 'window', 'localStorage', page.querySelector('script:not([src])')!.textContent!)(fake, { standalone }, {}, { getItem: () => null });
  expect(root.dataset.app).toBe(app);
  expect(base).toMatch(/:root\[data-app="ios"\], :root\[data-app="ios"\] body \{ min-height: 100lvh; \}/);
});
