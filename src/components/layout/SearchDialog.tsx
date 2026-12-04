import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { settleSaves } from '../../lib/autosave';
import { buildIndex, searchIndex, type SearchItem } from '../../lib/search';
import { Notice } from '../ui';
import { tr } from '../../i18n/tr';

const LIMIT = 40;

export const SearchDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState<SearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const userId = user!.id;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    let stale = false;
    settleSaves()
      .then(() => buildIndex(userId))
      .then((items) => !stale && setIndex(items))
      .catch((err) => {
        console.error('Search could not load:', err);
        if (!stale) setFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [userId]);

  const hits = index ? searchIndex(index, query) : [];

  const open = (item: SearchItem) => {
    dialogRef.current?.close();
    navigate(item.path);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.nativeEvent.isComposing) return;
    const rows = [...(listRef.current?.querySelectorAll('button') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1);
    e.preventDefault();
    if (at < 0) document.getElementById('search-text')?.focus();
    else rows[at]?.focus();
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
      onKeyDown={onKeyDown}
      aria-label={tr('Search everything')}
      className="mx-auto mb-auto mt-[8dvh] w-full max-w-xl rounded-panel border border-divider bg-surface p-0 text-ink shadow-float backdrop:bg-ink/40 max-sm:mx-0 max-sm:mt-0 max-sm:max-w-none max-sm:rounded-t-none"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hits[0]) open(hits[0]);
        }}
        className="flex items-center gap-1 p-3"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input id="search-text" autoFocus autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('Search everything')} aria-label={tr('Search everything')} className="field pl-10" />
        </div>
        <button type="button" onClick={() => dialogRef.current?.close()} className="btn btn-icon" aria-label={tr('Close search')}>
          <X className="h-5 w-5" />
        </button>
      </form>

      <p role="status" className="px-4 pb-3 text-caption text-muted">
        {failed
          ? ''
          : !index
            ? tr('Getting your notes ready')
            : !query.trim()
              ? tr('To-dos, priorities, schedules, reviews, goals, plans and challenges.')
              : hits.length === 0
                ? tr('Nothing found for “{0}”.', query.trim())
                : hits.length > LIMIT ? tr('{0} found, showing the first {1}. Add a word to narrow it down.', hits.length, LIMIT) : tr('{0} found.', hits.length)}
      </p>
      {failed && <div className="p-3 pt-0"><Notice tone="danger">{tr('Search could not load. Check your connection and open it again.')}</Notice></div>}

      {hits.length > 0 && (
        <ul ref={listRef} className="max-h-[60dvh] overflow-y-auto border-t border-divider">
          {hits.slice(0, LIMIT).map((item) => (
            <li key={item.id} className="border-b border-divider last:border-0">
              <button type="button" onClick={() => open(item)} className="block min-h-[56px] w-full px-4 py-2.5 text-left hover:bg-primary-tint focus-visible:bg-primary-tint focus-visible:outline-offset-[-2px]">
                <span className="line-clamp-2">{item.text}</span>
                <span className="block text-caption text-muted">{item.place}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
};
