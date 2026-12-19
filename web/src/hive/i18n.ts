import { createI18n } from '../shared/i18n';
import { STRINGS } from './strings';

export const { t, lang } = createI18n(STRINGS as Record<string, Record<string, string>>);
