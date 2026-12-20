// Crates had another name before, and the device's storage still used it: its keys ('games.<old>.*'), the IndexedDB
// copy of the level catalog and the ids of its achievements and counters ('<old>.<name>'). This moves them to the new
// name once, before anything reads them: main.tsx imports it first. The old name is kept here only to find the old data.
const OLD = 'sokoban';
const NEW = 'crates';
const ACHIEVEMENTS = ['games.achievements.v1', 'games.achievements.test.v1'];

export function moveRenamedStorage(storage: Storage = localStorage) {
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)!);
    for (const key of keys) {
      if (!key.startsWith(`games.${OLD}.`)) continue;
      const to = `games.${NEW}.` + key.slice(`games.${OLD}.`.length);
      if (storage.getItem(to) == null) storage.setItem(to, storage.getItem(key)!);
      storage.removeItem(key);
    }
    for (const key of ACHIEVEMENTS) {
      const v = storage.getItem(key);
      if (v?.includes(`"${OLD}.`)) storage.setItem(key, v.split(`"${OLD}.`).join(`"${NEW}.`));
    }
  } catch { /* storage unavailable or full: nothing kept to move */ }
  // the catalog is a copy of the server's levels: fetched again under the new name
  try { globalThis.indexedDB?.deleteDatabase(`games.${OLD}`); } catch { /* storage unavailable */ }
}

moveRenamedStorage();
