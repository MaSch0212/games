// The app's versions the server has run, each with the moment it first started there (UTC), and the version it runs
// now (server/internal/versions). What's new dates an announcement by the first version after the one it was written
// for; the home page shows the running version on the release notes button. Asked once per page load; offline or
// from a server without the list, there is none (no dates, the app's own version on the button).
import { createResource, createRoot } from 'solid-js';
import { dateLang } from './i18n';

export type ServerVersions = { current: string; versions: { version: string; firstStarted: string }[] };

let loaded: Promise<ServerVersions | null> | null = null;
function load(): Promise<ServerVersions | null> {
  loaded ??= fetch('/api/versions')
    .then(async (res) => {
      if (!res.ok) return null;
      const v: unknown = await res.json();
      const o = v as Partial<ServerVersions> | null;
      return o && Array.isArray(o.versions) ? { current: typeof o.current === 'string' ? o.current : '', versions: o.versions } : null;
    })
    .catch(() => null);
  return loaded;
}

let resource: ReturnType<typeof createResource<ServerVersions | null>>[0] | null = null;
/** The server's versions, as a signal (undefined while loading, null when there are none). */
export function serverVersions() {
  resource ??= createRoot(() => createResource(load)[0]); // one for the whole app, owned by no page
  return resource();
}

/** Compares two versions (1.10.0 after 1.9.2); parts that are not numbers count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0), pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/**
 * When the first version after `after` started on the server (UTC, ISO), or null: an announcement written while the
 * app was at `after` came out with the next version.
 */
export function releasedAfter(after: string, list: ServerVersions['versions']): string | null {
  const later = list.filter((v) => compareVersions(v.version, after) > 0).map((v) => v.firstStarted).sort();
  return later[0] ?? null;
}

/** A moment in UTC as a date in the player's time zone and language, e.g. 19 December 2026. */
export const localDate = (iso: string, lang: string) => new Date(iso).toLocaleDateString(dateLang(lang), { day: 'numeric', month: 'long', year: 'numeric' });

/** The version to show for this app: the server's, else the one this app was built with. */
export const deployedVersion = () => serverVersions()?.current || __APP_VERSION__;
