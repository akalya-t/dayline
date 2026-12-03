import { useEffect } from 'react';

const visible = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.offsetParent !== null);

/** Moves focus to a field that is about to appear, marked with data-field. */
export function focusField(name: string): void {
  setTimeout(() => visible(`[data-field="${CSS.escape(name)}"]`)?.focus(), 30);
}

/** Brings the item named in the address into view once the page has loaded. Marked with data-item. */
export function useShowItem(ready: boolean, id: string | null): void {
  useEffect(() => {
    if (ready && id) visible(`[data-item="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
  }, [ready, id]);
}
