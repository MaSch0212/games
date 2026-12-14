import { afterEach, expect, test, vi } from 'vitest';

// a device whose light setting the test turns on and off
function device(light: boolean) {
  const listeners: ((e: { matches: boolean }) => void)[] = [];
  const mq = { matches: light, addEventListener: (_: string, f: (e: { matches: boolean }) => void) => listeners.push(f) };
  vi.stubGlobal('matchMedia', () => mq);
  return (on: boolean) => { mq.matches = on; for (const f of listeners) f({ matches: on }); };
}

const load = async () => {
  vi.resetModules();
  const m = await import('./theme');
  m.watchTheme();
  return m;
};
const shown = () => document.documentElement.dataset.theme;

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
});

test('follows the device, also when it changes', async () => {
  const set = device(true);
  document.head.innerHTML = '<meta name="theme-color" content="#14171f">';
  await load();
  expect(shown()).toBe('light');
  expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#eef1f7');
  set(false);
  expect(shown()).toBe('dark');
  expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#14171f');
});

test('a chosen theme stays whatever the device says, and is remembered', async () => {
  const set = device(false);
  let m = await load();
  m.setTheme('light');
  set(false);
  expect(shown()).toBe('light');
  m = await load();
  expect(m.chosenTheme()).toBe('light');
  expect(shown()).toBe('light');
  m.setTheme(null);
  expect(shown()).toBe('dark');
  expect(localStorage.getItem('games.theme')).toBeNull();
});

test('tells the canvases when the theme changes', async () => {
  device(false);
  const m = await load();
  const seen: string[] = [];
  const stop = m.onThemeChange((t) => seen.push(t));
  m.setTheme('light');
  stop();
  m.setTheme('dark');
  expect(seen).toEqual(['light']);
});
