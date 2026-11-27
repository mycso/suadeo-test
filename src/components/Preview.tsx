import { useMemo, type CSSProperties } from 'react';
import { useBuilderSelector } from '../hooks/useBuilder';
import { selectLayout } from '../state/selectors';
import { compareReadingOrder, GRID_COLUMNS, ROW_HEIGHT } from '../utils/helpers';
import { BlockContent } from './BlockContent';
import type { PreviewWidth } from './Toolbar';

const FRAME_WIDTH: Record<PreviewWidth, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
};

/**
 * Renders the layout the way it would be published. It uses CSS grid rather
 * than absolute positioning, and a container query switches it to a single
 * stacked column (in reading order) when the frame is narrow. See .preview-*
 * in styles.css.
 */
export function Preview({ width }: { width: PreviewWidth }) {
  const layout = useBuilderSelector(selectLayout);

  const items = useMemo(() => {
    const blocks = layout.order.flatMap((id) => {
      const b = layout.blocks[id];
      return b ? [b] : [];
    });
    const reading = [...blocks].sort(compareReadingOrder);
    const readingIndex = new Map(reading.map((b, i) => [b.id, i]));
    return blocks.map((block, z) => ({
      block,
      style: {
        '--x': block.x + 1,
        '--y': block.y + 1,
        '--w': block.w,
        '--h': block.h,
        '--order': readingIndex.get(block.id) ?? 0,
        zIndex: z,
      } as CSSProperties,
    }));
  }, [layout]);

  const gridStyle = useMemo(
    () => ({ '--cols': GRID_COLUMNS, '--row': `${ROW_HEIGHT}px` }) as CSSProperties,
    [],
  );

  return (
    <div className="overflow-x-auto pb-4">
      <p className="mb-3 text-center text-xs text-ink-muted">
        {width === 'desktop' ? 'Full width' : `${FRAME_WIDTH[width]} wide`} · links are live in preview
      </p>
      <div
        className="preview-frame mx-auto rounded-xl border border-line bg-white p-4 shadow-lg shadow-slate-900/5"
        style={{ maxWidth: FRAME_WIDTH[width] }}
      >
        {items.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-1 p-6 text-center text-ink-muted">
            <p className="text-base font-semibold text-ink">Nothing to preview</p>
            <p>Switch to Edit and add some blocks.</p>
          </div>
        ) : (
          <div className="preview-grid" style={gridStyle}>
            {items.map(({ block, style }) => (
              <div key={block.id} className={`preview-item preview-${block.type}`} style={style}>
                <BlockContent block={block} interactive />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
