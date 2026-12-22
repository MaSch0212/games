// Tells when progress from the account (other devices) came into this one: a game's results, own levels, scores. The
// achievements listen, so what such progress reaches is given without a banner (achievements/store.ts `settle`).
const listeners = new Set<() => void>();

/** Calls f each time synced data changed something on this device. */
export function onSynced(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Synced data changed something here. */
export const synced = () => listeners.forEach((f) => f());
