/**
 * Debounced saves, one slot per key. Saving a to-do never cancels a pending
 * save of, say, the priorities list.
 */
export type SaveState = 'saved' | 'saving' | 'offline_queued' | 'error';

interface Pending {
  timer: ReturnType<typeof setTimeout>;
  run: () => Promise<unknown>;
}

const pending = new Map<string, Pending>();
const inFlight = new Set<Promise<void>>();
const listeners = new Set<(state: SaveState) => void>();
let failed = false;
/** Supplied by the store: how many changes still wait to reach the cloud. */
let queuedCount: () => number = () => 0;

export function setQueuedCounter(fn: () => number): void {
  queuedCount = fn;
}

export function onSaveState(fn: (state: SaveState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function publishSaveState(): void {
  const state: SaveState =
    pending.size || inFlight.size ? 'saving' : failed ? 'error' : queuedCount() ? 'offline_queued' : 'saved';
  listeners.forEach((fn) => fn(state));
}

function start(key: string): void {
  const entry = pending.get(key);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(key);
  const job: Promise<void> = entry
    .run()
    .then(
      () => {
        failed = false;
      },
      (err) => {
        failed = true;
        console.error('Save failed:', err);
      }
    )
    .finally(() => {
      inFlight.delete(job);
      publishSaveState();
    });
  inFlight.add(job);
}

export function triggerSave(key: string, run: () => Promise<unknown>, delay = 800): void {
  const existing = pending.get(key);
  if (existing) clearTimeout(existing.timer);
  pending.set(key, { run, timer: setTimeout(() => start(key), delay) });
  publishSaveState();
}

/** Runs every waiting save now and waits for all of them. Call before loading a page's data. */
export async function settleSaves(): Promise<void> {
  [...pending.keys()].forEach(start);
  await Promise.all(inFlight);
}

if (typeof window !== 'undefined') {
  const flush = () => [...pending.keys()].forEach(start);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}
