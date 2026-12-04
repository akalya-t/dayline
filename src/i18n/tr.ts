import { storageKey } from '../config/brand.config';
import { tamil } from './tamil';
import type { Language } from './translations';

export const LANGUAGE_KEY = storageKey('language');

let current: Language = localStorage.getItem(LANGUAGE_KEY) === 'ta' ? 'ta' : 'en';

export const currentLanguage = () => current;

/** Set by LanguageProvider, which also redraws every page. */
export function setCurrentLanguage(language: Language): void {
  current = language;
}

type Value = string | number;

/**
 * Text in the chosen language. The English sentence is the key, so English needs no list
 * and a missing Tamil line falls back to English. {0}, {1} are filled from the values.
 * Call it while drawing, never in a constant at the top of a file.
 */
export function tr(text: string, ...values: Value[]): string {
  const line = current === 'ta' ? tamil[text] ?? text : text;
  return values.length ? line.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)] ?? '')) : line;
}

/** For counts: one sentence for exactly one, another for the rest. {0} is the count. */
export const trn = (count: number, one: string, many: string, ...values: Value[]) =>
  tr(count === 1 ? one : many, count, ...values);
