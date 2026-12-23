import { expect, test, vi } from 'vitest';
import { dismissInstall, offerInstall } from './InstallHint';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 20_0 like Mac OS X) AppleWebKit/605.1.15 Version/20.0 Mobile/15E148 Safari/604.1';
const device = (userAgent: string, standalone = false) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
};

test.each([['an iPhone', IPHONE, false, true], ['the installed app', IPHONE, true, false], ['a desktop', 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', false, false]])('on %s', (_, ua, standalone, offered) => {
  device(ua, standalone);
  expect(offerInstall()).toBe(offered);
});

test('stays dismissed', () => {
  device(IPHONE);
  dismissInstall();
  expect(offerInstall()).toBe(false);
});
