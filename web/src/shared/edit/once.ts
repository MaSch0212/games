// What an editor shows once on a device and never again: How it works at the start, a hint that was closed.
export const seen = (key: string) => { try { return localStorage.getItem(key) !== null; } catch { return true; } };
export const markSeen = (key: string) => { try { localStorage.setItem(key, '1'); } catch { /* storage unavailable */ } };
