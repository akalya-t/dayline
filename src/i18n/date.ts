import { format as formatDate } from 'date-fns';
import { ta } from 'date-fns/locale/ta';
import { currentLanguage } from './tr';

/** date-fns format with month and day names in the chosen language. */
export const format = (date: Date, pattern: string): string =>
  formatDate(date, pattern, currentLanguage() === 'ta' ? { locale: ta } : undefined);
