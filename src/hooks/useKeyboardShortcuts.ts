import { useEffect, useRef } from 'react';
import { isEditableTarget } from '../utils/helpers';
import { useBuilderActions, useBuilderStore } from './useBuilder';

interface Options {
  enabled: boolean;
  onSave: () => void;
}

/**
 * Delete / Backspace   remove selected block
 * Arrow keys           move selected block by one cell
 * Ctrl/Cmd + Z         undo, + Shift (or Ctrl + Y) to redo
 * Ctrl/Cmd + D         duplicate
 * Ctrl/Cmd + S         save now
 * Escape               clear selection
 */
export function useKeyboardShortcuts({ enabled, onSave }: Options) {
  const store = useBuilderStore();
  const actions = useBuilderActions();
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 's') {
        e.preventDefault();
        onSaveRef.current();
        return;
      }

      // Leave typing (and the browser's own undo inside inputs) alone.
      if (isEditableTarget(e.target)) return;

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) actions.redo();
        else actions.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        actions.redo();
        return;
      }

      const selectedId = store.getState().selectedId;
      if (!selectedId) return;

      if (mod && key === 'd') {
        e.preventDefault();
        actions.duplicate(selectedId);
        return;
      }

      switch (e.key) {
        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          actions.remove(selectedId);
          break;
        case 'Escape':
          actions.select(null);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          actions.nudge(selectedId, -1, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          actions.nudge(selectedId, 1, 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          actions.nudge(selectedId, 0, -1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          actions.nudge(selectedId, 0, 1);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, store, actions]);
}
