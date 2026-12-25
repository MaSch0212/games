import { createI18n } from '../shared/i18n';
import { STRINGS } from './strings';

export const { t, lang } = createI18n(STRINGS as Record<string, Record<string, string>>);
/** The translated name, or the name itself. */
export const tr = (prefix: string, name: string) => (t(prefix + name) === prefix + name ? name : t(prefix + name));
/** A number with thousands separators, in the page's language. */
export const fmt = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);
