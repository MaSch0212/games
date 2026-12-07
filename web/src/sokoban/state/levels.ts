// The server's levels.
import type { Lab, LevelDef } from './types';

export type Catalog = { version: string; campaign: LevelDef[]; lab: Lab };

let loading: Promise<Catalog> | null = null;

async function download(): Promise<Catalog> {
  const res = await fetch('/api/catalog');
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  return res.json();
}

/** One request per page load; a failed one is tried again the next time. */
export function loadCatalog(): Promise<Catalog> {
  loading ??= download().catch((e) => { loading = null; throw e; });
  return loading;
}

export const loadCampaign = async () => (await loadCatalog()).campaign;
export const loadLab = async () => (await loadCatalog()).lab;

/** Drops the loaded catalog, so the next load reads it again. */
export function forgetCatalog() {
  loading = null;
}
