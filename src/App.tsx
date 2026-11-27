import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from './components/Canvas';
import { LayersPanel } from './components/LayersPanel';
import { Notices } from './components/Notices';
import { Palette } from './components/Palette';
import { Preview } from './components/Preview';
import { PropertiesPanel } from './components/PropertiesPanel';
import { Toolbar, type Mode, type PreviewWidth } from './components/Toolbar';
import { kbd } from './components/ui';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useNotify } from './hooks/useNotices';
import { usePersistence } from './hooks/usePersistence';
import { loadFromStorage } from './services/storage';
import { BuilderProvider } from './state/BuilderProvider';
import { NoticeProvider } from './state/NoticeProvider';
import type { Layout } from './types/block';

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ['Double-click'], label: 'edit text' },
  { keys: ['←', '→', '↑', '↓'], label: 'move' },
  { keys: ['Del'], label: 'delete' },
  { keys: ['Ctrl', 'Z'], label: 'undo' },
  { keys: ['Ctrl', 'Shift', 'Z'], label: 'redo' },
  { keys: ['Ctrl', 'D'], label: 'duplicate' },
  { keys: ['Esc'], label: 'deselect' },
];

function ShortcutHints() {
  return (
    <ul className="mt-3 hidden flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted md:flex" aria-label="Keyboard shortcuts">
      {SHORTCUTS.map(({ keys, label }) => (
        <li key={label} className="flex items-center gap-1">
          {keys.map((k) => (
            <kbd key={k} className={kbd}>
              {k}
            </kbd>
          ))}
          <span className="ml-0.5">{label}</span>
        </li>
      ))}
    </ul>
  );
}

interface Restored {
  layout?: Layout;
  problem?: string;
  warnings?: string[];
}

function restoreSavedLayout(): Restored {
  const result = loadFromStorage();
  if (!result) return {};
  if (!result.ok) return { problem: result.error };
  return { layout: result.layout, warnings: result.warnings };
}

function Builder({ restored }: { restored: Restored }) {
  const [mode, setMode] = useState<Mode>('edit');
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>('desktop');
  const canvasRef = useRef<HTMLDivElement>(null);
  const { notify } = useNotify();
  const { status, savedAt, saveNow } = usePersistence();

  const handleSave = useCallback(() => {
    if (saveNow()) notify('success', 'Layout saved.');
    else notify('error', 'Could not save. Browser storage may be full or disabled.');
  }, [saveNow, notify]);

  useKeyboardShortcuts({ enabled: mode === 'edit', onSave: handleSave });

  // Tell the user once if their saved layout couldn't be (fully) restored.
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return;
    reported.current = true;
    if (restored.problem) {
      notify('error', `Your saved layout couldn't be loaded and was ignored: ${restored.problem}`);
    } else if (restored.warnings?.length) {
      notify('warning', 'Some saved blocks were invalid and have been removed.', restored.warnings);
    }
  }, [restored, notify]);

  return (
    <div className="flex min-h-screen flex-col">
      <Toolbar
        mode={mode}
        onModeChange={setMode}
        previewWidth={previewWidth}
        onPreviewWidthChange={setPreviewWidth}
        saveStatus={status}
        savedAt={savedAt}
        onSave={handleSave}
      />
      <Notices />
      {mode === 'edit' ? (
        <main className="grid flex-1 grid-cols-1 items-start gap-3 p-3 md:grid-cols-[220px_minmax(0,1fr)_260px] md:gap-4 md:p-4 xl:grid-cols-[248px_minmax(0,1fr)_300px]">
          <div className="flex flex-col gap-3 md:sticky md:top-[72px] md:gap-4">
            <Palette canvasRef={canvasRef} />
            <LayersPanel />
          </div>
          <section className="min-w-0" aria-label="Editor">
            <Canvas ref={canvasRef} />
            <ShortcutHints />
          </section>
          <PropertiesPanel />
        </main>
      ) : (
        <main className="flex-1 p-3 md:p-6">
          <Preview width={previewWidth} />
        </main>
      )}
    </div>
  );
}

export default function App() {
  // Read once, before the store is created, so the first render already has the layout.
  const [restored] = useState(restoreSavedLayout);

  return (
    <NoticeProvider>
      <BuilderProvider initialLayout={restored.layout}>
        <Builder restored={restored} />
      </BuilderProvider>
    </NoticeProvider>
  );
}
