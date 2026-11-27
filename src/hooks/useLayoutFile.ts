import { useCallback, useRef, useState } from 'react';
import { downloadLayout, readFileAsText } from '../services/storage';
import { MAX_IMPORT_BYTES, parseLayout } from '../utils/serialize';
import { useBuilderActions, useBuilderStore } from './useBuilder';
import { useNotify } from './useNotices';

/** Import / export of layout JSON files. */
export function useLayoutFile() {
  const store = useBuilderStore();
  const actions = useBuilderActions();
  const { notify } = useNotify();
  const [importing, setImporting] = useState(false);
  const busy = useRef(false);

  const exportLayout = useCallback(() => {
    const { layout } = store.getState();
    if (layout.order.length === 0) {
      notify('info', 'Nothing to export yet, the canvas is empty.');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadLayout(layout, `layout-${stamp}.json`);
  }, [store, notify]);

  const importLayout = useCallback(
    async (file: File) => {
      if (busy.current) return;
      if (file.size > MAX_IMPORT_BYTES) {
        notify('error', 'That file is too large to import (max 2 MB).');
        return;
      }
      busy.current = true;
      setImporting(true);
      try {
        const text = await readFileAsText(file);
        const result = parseLayout(text);
        if (!result.ok) {
          notify('error', `Import failed: ${result.error}`);
          return;
        }
        actions.load(result.layout);
        const n = result.layout.order.length;
        if (result.warnings.length > 0) {
          notify('warning', `Imported ${n} block${n === 1 ? '' : 's'}, some entries were skipped.`, result.warnings);
        } else {
          notify('success', `Imported ${n} block${n === 1 ? '' : 's'}.`);
        }
      } catch {
        notify('error', 'Could not read that file.');
      } finally {
        busy.current = false;
        setImporting(false);
      }
    },
    [actions, notify],
  );

  return { importing, importLayout, exportLayout };
}
