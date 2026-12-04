import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loading, Notice } from '../components/ui';
import { settleSaves } from './autosave';
import { tr } from '../i18n/tr';

/**
 * Loads page data whenever `key` changes, after any unsaved edits have landed.
 * `load` returns a function that applies the result; it only runs if the page still wants it.
 */
export function useLoad(key: string, load: () => Promise<() => void>) {
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const loadRef = useRef(load);
  const run = useRef(0);

  useEffect(() => {
    loadRef.current = load;
  });

  const reload = useCallback(async () => {
    const mine = ++run.current;
    try {
      await settleSaves();
      const apply = await loadRef.current();
      if (mine !== run.current) return;
      apply();
      setFailed(false);
      setDoneKey(key);
    } catch (err) {
      if (mine !== run.current) return;
      console.error('Could not load the page:', err);
      setFailed(true);
    }
  }, [key]);

  useEffect(() => {
    void reload();
    return () => {
      run.current++;
    };
  }, [reload]);

  useEffect(() => {
    const onRestored = () => void reload();
    window.addEventListener('data_restored', onRestored);
    return () => window.removeEventListener('data_restored', onRestored);
  }, [reload]);

  return { ready: doneKey === key && !failed, failed, reload };
}

export const LoadState: React.FC<{ failed: boolean; reload: () => void; label: string }> = ({ failed, reload, label }) =>
  failed ? (
    <Notice tone="danger" actions={<button type="button" className="btn btn-quiet" onClick={reload}>{tr('Try again')}</button>}>
      {tr('This page could not load. Check your connection.')}
    </Notice>
  ) : (
    <Loading label={label} />
  );
