// iOS has no install prompt, so a card on the home page (home/Messages.tsx) says how to put the app on the home screen.
// Closed once, it is gone for good.
const KEY = 'games.installHint';

export function offerInstall(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  try {
    return ios && !installed && !localStorage.getItem(KEY);
  } catch {
    return ios && !installed;
  }
}

export function dismissInstall() {
  try { localStorage.setItem(KEY, 'dismissed'); } catch { /* storage unavailable */ }
}
