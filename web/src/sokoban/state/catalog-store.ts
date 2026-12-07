// The copy of the server's levels kept on the device (IndexedDB). Storage may be missing or blocked (private mode),
// so both functions only try.
import type { Catalog } from './levels';

const KEY = 'current';

function run<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('games.sokoban', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('catalog');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('catalog', mode);
      const request = use(tx.objectStore('catalog'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export const readCatalog = (): Promise<unknown> => run('readonly', (s) => s.get(KEY)).catch(() => undefined);

export const writeCatalog = (catalog: Catalog): Promise<void> =>
  run('readwrite', (s) => s.put(catalog, KEY)).then(() => {}, () => {});
