import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { DragEvent, PointerEvent } from 'react';
import { useBuilderActions, useBuilderSelector, useBuilderStore } from '../hooks/useBuilder';
import { useNotify } from '../hooks/useNotices';
import { prepareImageUpload } from '../utils/imageUpload';
import { selectBottomRow, selectOrder } from '../state/selectors';
import { GRID_COLUMNS, MIN_CANVAS_ROWS, pointToCell, ROW_HEIGHT } from '../utils/helpers';
import { Block } from './Block';
import { Icon } from './Icon';
import { firstImageFile } from './ImageSourceField';
import { cx, panel } from './ui';

const EXTRA_ROWS = 8;

const hasFiles = (e: { dataTransfer: DataTransfer | null }) => !!e.dataTransfer?.types.includes('Files');

export const Canvas = forwardRef<HTMLDivElement>(function Canvas(_props, forwardedRef) {
  const order = useBuilderSelector(selectOrder);
  const bottomRow = useBuilderSelector(selectBottomRow);
  const actions = useBuilderActions();
  const store = useBuilderStore();
  const { notify } = useNotify();

  const boardRef = useRef<HTMLDivElement>(null);
  const columnWidthRef = useRef(0);
  useImperativeHandle(forwardedRef, () => boardRef.current as HTMLDivElement);

  // Column width lives in a ref, not state: blocks read it only while
  // dragging, so resizing the window doesn't re-render the board.
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const measure = () => {
      columnWidthRef.current = el.clientWidth / GRID_COLUMNS;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const getColumnWidth = useCallback(() => columnWidthRef.current, []);

  // A file dropped anywhere outside the canvas would make the browser open it
  // and leave the editor (losing unsaved work), so ignore those drops.
  useEffect(() => {
    const block = (e: globalThis.DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const setFileOver = (over: boolean) => boardRef.current?.classList.toggle('is-drop-target', over);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setFileOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
    setFileOver(false);
  }, []);

  /** Image file dropped on an image block replaces its picture; anywhere else adds a new image block there. */
  const handleDrop = useCallback(
    async (e: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setFileOver(false);
      const board = boardRef.current;
      const file = firstImageFile(e.dataTransfer.files);
      if (!board || !file) return;
      // Read everything off the event before awaiting.
      const targetId = e.target instanceof Element ? e.target.closest('[data-block-id]')?.getAttribute('data-block-id') : null;
      const cell = pointToCell(board, e.clientX, e.clientY);

      const result = await prepareImageUpload(file);
      if (!result.ok) {
        notify('error', result.error);
        return;
      }
      const target = targetId ? store.getState().layout.blocks[targetId] : undefined;
      if (target?.type === 'image') {
        actions.updateProps(target.id, { src: result.src });
        actions.select(target.id);
      } else {
        const at = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
        actions.addBlock('image', { x: at(cell.x), y: at(cell.y) }, { src: result.src });
      }
    },
    [actions, notify, store],
  );

  const handleBackgroundPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) actions.select(null);
    },
    [actions],
  );

  const rows = Math.max(MIN_CANVAS_ROWS, bottomRow + EXTRA_ROWS);

  return (
    <div className={cx(panel, 'p-2 sm:p-3')}>
      <div
        ref={boardRef}
        className="canvas"
        style={{ height: rows * ROW_HEIGHT }}
        data-canvas
        onPointerDown={handleBackgroundPointerDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label="Canvas"
      >
        {order.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 p-6 text-center text-ink-muted">
            <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden>
              <Icon name="cursor" size={22} />
            </span>
            <p className="text-base font-semibold text-ink">Your canvas is empty</p>
            <p className="max-w-xs text-sm">Drag a block from the palette, click one to add it, or drop an image file here.</p>
          </div>
        )}
        {order.map((id) => (
          <Block key={id} id={id} getColumnWidth={getColumnWidth} />
        ))}
      </div>
    </div>
  );
});
