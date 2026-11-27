import { memo, useCallback, useRef, type ChangeEvent } from 'react';
import { useBuilderActions, useBuilderSelector } from '../hooks/useBuilder';
import { useLayoutFile } from '../hooks/useLayoutFile';
import type { SaveStatus } from '../hooks/usePersistence';
import { selectBlockCount, selectCanRedo, selectCanUndo } from '../state/selectors';
import { generateStressLayout } from '../utils/stressTest';
import { Icon, type IconName } from './Icon';
import { btn, cx, segmentedGroup, segmentedItem } from './ui';

export type Mode = 'edit' | 'preview';
export type PreviewWidth = 'desktop' | 'tablet' | 'mobile';

interface Props {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  previewWidth: PreviewWidth;
  onPreviewWidthChange: (width: PreviewWidth) => void;
  saveStatus: SaveStatus;
  savedAt: Date | null;
  onSave: () => void;
}

const PREVIEW_WIDTHS: Array<{ value: PreviewWidth; icon: IconName }> = [
  { value: 'desktop', icon: 'monitor' },
  { value: 'tablet', icon: 'tablet' },
  { value: 'mobile', icon: 'phone' },
];

const toolBtn = cx(btn.base, btn.md, btn.ghost);

function Divider() {
  return <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />;
}

function statusLabel(status: SaveStatus, savedAt: Date | null) {
  if (status === 'error') return 'Could not save (storage full or disabled)';
  if (status === 'pending') return 'Saving…';
  if (!savedAt) return 'All changes saved';
  return `Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function ToolbarView({ mode, onModeChange, previewWidth, onPreviewWidthChange, saveStatus, savedAt, onSave }: Props) {
  const actions = useBuilderActions();
  const canUndo = useBuilderSelector(selectCanUndo);
  const canRedo = useBuilderSelector(selectCanRedo);
  const count = useBuilderSelector(selectBlockCount);
  const { importing, importLayout, exportLayout } = useLayoutFile();
  const fileInput = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Reset so picking the same file again still fires a change event.
      e.target.value = '';
      if (file) void importLayout(file);
    },
    [importLayout],
  );

  const handleClear = useCallback(() => {
    if (window.confirm('Remove all blocks from the canvas? You can undo this.')) actions.clear();
  }, [actions]);

  const handleStress = useCallback(() => actions.load(generateStressLayout(1000)), [actions]);

  const statusDot =
    saveStatus === 'error' ? 'bg-red-500' : saveStatus === 'pending' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500';

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-white/85 px-3 py-2.5 backdrop-blur-md sm:px-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-accent text-white shadow-sm" aria-hidden>
            <Icon name="bolt" size={15} />
          </span>
          Block Builder
        </h1>
        <div className={segmentedGroup} role="group" aria-label="Mode">
          <button type="button" className={segmentedItem(mode === 'edit')} aria-pressed={mode === 'edit'} onClick={() => onModeChange('edit')}>
            <Icon name="pencil" size={14} />
            Edit
          </button>
          <button type="button" className={segmentedItem(mode === 'preview')} aria-pressed={mode === 'preview'} onClick={() => onModeChange('preview')}>
            <Icon name="eye" size={14} />
            Preview
          </button>
        </div>
        {mode === 'preview' && (
          <div className={segmentedGroup} role="group" aria-label="Preview width">
            {PREVIEW_WIDTHS.map(({ value, icon }) => (
              <button
                key={value}
                type="button"
                className={segmentedItem(previewWidth === value)}
                aria-pressed={previewWidth === value}
                onClick={() => onPreviewWidthChange(value)}
              >
                <Icon name={icon} size={14} />
                <span className="hidden sm:inline">{value}</span>
                <span className="sr-only sm:hidden">{value}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button type="button" className={toolBtn} onClick={actions.undo} disabled={!canUndo} title="Undo (Ctrl+Z)">
          <Icon name="undo" />
          <span className="hidden lg:inline">Undo</span>
          <span className="sr-only lg:hidden">Undo</span>
        </button>
        <button type="button" className={toolBtn} onClick={actions.redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
          <Icon name="redo" />
          <span className="hidden lg:inline">Redo</span>
          <span className="sr-only lg:hidden">Redo</span>
        </button>
        <Divider />
        <button type="button" className={toolBtn} onClick={() => fileInput.current?.click()} disabled={importing} title="Import a layout from a JSON file">
          {importing ? (
            <>
              <span className="size-3.5 animate-spin rounded-full border-2 border-line-strong border-t-accent" aria-hidden />
              Importing…
            </>
          ) : (
            <>
              <Icon name="upload" />
              Import
            </>
          )}
        </button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={handleFile} />
        <button type="button" className={toolBtn} onClick={exportLayout} disabled={count === 0} title="Download the layout as JSON">
          <Icon name="download" />
          Export
        </button>
        <button
          type="button"
          className={cx(toolBtn, 'hover:enabled:bg-red-50 hover:enabled:text-red-600')}
          onClick={handleClear}
          disabled={count === 0}
          title="Remove all blocks (can be undone)"
        >
          <Icon name="trash" />
          Clear
        </button>
        {import.meta.env.DEV && (
          <button
            type="button"
            className={cx(btn.base, btn.sm, 'border border-dashed border-line-strong text-ink-muted hover:bg-slate-50')}
            onClick={handleStress}
            title="Dev only: load 1000 blocks for profiling"
          >
            Stress test
          </button>
        )}
        <Divider />
        <button
          type="button"
          className={cx(
            'inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-slate-100',
            saveStatus === 'error' ? 'text-red-600' : 'text-ink-muted',
          )}
          onClick={onSave}
          title="Save now (Ctrl+S)"
        >
          <span className={cx('size-2 rounded-full', statusDot)} aria-hidden />
          {statusLabel(saveStatus, savedAt)}
        </button>
      </div>
    </header>
  );
}

export const Toolbar = memo(ToolbarView);
