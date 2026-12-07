// The server's levels. A copy is kept on the device, so the game starts without the server; checkForUpdate() replaces
// the copy when the server's levels changed.
import { createSignal } from 'solid-js';
import { readCatalog, writeCatalog } from './catalog-store';
import type { Lab, LevelDef } from './types';

export type Catalog = { version: string; campaign: LevelDef[]; lab: Lab };

let loading: Promise<Catalog> | null = null;
let failed = false;

/** Changes when other levels became available: overview lists load again. An open level is left alone. */
const [catalogVersion, setCatalogVersion] = createSignal('');
export { catalogVersion };

// a proxy error page or a Wi-Fi login page must never replace the copy
function isCatalog(x: unknown): x is Catalog {
  const c = x as Catalog | undefined;
  return !!c && typeof c.version === 'string' && c.version !== '' && Array.isArray(c.campaign) && c.campaign.length > 0 && Array.isArray(c.lab?.sets);
}

async function download(): Promise<Catalog> {
  const res = await fetch('/api/catalog');
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const catalog: unknown = await res.json();
  if (!isCatalog(catalog)) throw new Error('not a level catalog');
  await writeCatalog(catalog);
  return catalog;
}

async function read(): Promise<Catalog> {
  const copy = await readCatalog();
  return isCatalog(copy) ? copy : download();
}

/** Read once per page load; a failed load is tried again the next time. */
export function loadCatalog(): Promise<Catalog> {
  loading ??= read().catch((e) => { loading = null; failed = true; throw e; });
  return loading;
}

export const loadCampaign = async () => (await loadCatalog()).campaign;
export const loadLab = async () => (await loadCatalog()).lab;

export async function checkForUpdate(): Promise<void> {
  try {
    const res = await fetch('/api/catalog/version', { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.json();
    let current = await loadCatalog();
    if (typeof version === 'string' && version !== current.version) {
      current = await download();
      loading = Promise.resolve(current);
    } else if (!failed) {
      return;
    }
    failed = false;
    setCatalogVersion(current.version);
  } catch { /* no server: keep what we have */ }
}

/** Checks now, when the network returns and when the app comes to the front. */
export function watchForUpdates(): () => void {
  const onShow = () => { if (document.visibilityState === 'visible') void checkForUpdate(); };
  window.addEventListener('online', checkForUpdate);
  document.addEventListener('visibilitychange', onShow);
  void checkForUpdate();
  return () => {
    window.removeEventListener('online', checkForUpdate);
    document.removeEventListener('visibilitychange', onShow);
  };
}

/** Drops the loaded catalog, so the next load reads it again. */
export function forgetCatalog() {
  loading = null;
  failed = false;
  setCatalogVersion('');
}
