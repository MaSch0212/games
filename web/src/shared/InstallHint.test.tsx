import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { InstallHint } from './InstallHint';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 20_0 like Mac OS X) AppleWebKit/605.1.15 Version/20.0 Mobile/15E148 Safari/604.1';
const device = (userAgent: string, standalone = false) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
};

test('explains installing on an iPhone', () => {
  device(IPHONE);
  render(() => <InstallHint />);
  expect(screen.getByText(/Add to Home Screen/)).toBeTruthy();
});

test.each([['installed app', IPHONE, true], ['desktop', 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', false]])('stays away in the %s', (_, ua, standalone) => {
  device(ua, standalone);
  render(() => <InstallHint />);
  expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
});

test('stays dismissed', () => {
  device(IPHONE);
  const first = render(() => <InstallHint />);
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
  first.unmount();
  render(() => <InstallHint />);
  expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
});
