import { createI18n } from '../shared/i18n';
import { STRINGS } from './strings';

export const { t, lang } = createI18n(STRINGS as Record<string, Record<string, string>>);
/** The translated name, or the name itself. */
export const tr = (prefix: string, name: string) => (t(prefix + name) === prefix + name ? name : t(prefix + name));
