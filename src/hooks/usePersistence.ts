import { useCallback, useEffect, useRef, useState } from 'react';
import { saveToStorage } from '../services/storage';
import { useBuilderStore } from './useBuilder';

export type SaveStatus = 'saved' | 'pending' | 'error';

const DEBOUNCE_MS = 500;

/**
 * Autosaves the layout to localStorage, debounced so a burst of edits
 * (typing, nudging with arrow keys) is written once. Saving is driven by a
 * store subscription rather than by rendering, so this hook re-renders only
 * when the status label changes.
 */
export function usePersistence() {
  const store = useBuilderStore();
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef(store.getState().layout);

  const saveNow = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const layout = store.getState().layout;
    if (saveToStorage(layout)) {
      lastSaved.current = layout;
      setStatus('saved');
      setSavedAt(new Date());
      return true;
    }
    setStatus('error');
    return false;
  }, [store]);

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      // Selection and history changes don't need saving.
      if (store.getState().layout === lastSaved.current) return;
      setStatus('pending');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(saveNow, DEBOUNCE_MS);
    });

    // Don't lose the last half second of edits when the tab closes.
    const flush = () => {
      if (timer.current) saveNow();
    };
    window.addEventListener('pagehide', flush);

    return () => {
      unsubscribe();
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [store, saveNow]);

  return { status, savedAt, saveNow };
}
