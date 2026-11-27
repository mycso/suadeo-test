import { useCallback, useState, type ReactNode, type UIEvent } from 'react';

interface Props {
  count: number;
  rowHeight: number;
  height: number;
  overscan?: number;
  renderRow: (index: number) => ReactNode;
  getKey: (index: number) => string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Fixed-row-height windowing. Only the rows in view (plus overscan) are
 * mounted, so the list costs the same with 20 or 2000 blocks. Rows are
 * fixed height, so no library is needed for this.
 */
export function VirtualList({
  count,
  rowHeight,
  height,
  overscan = 4,
  renderRow,
  getKey,
  className,
  ariaLabel,
}: Props) {
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const totalHeight = count * rowHeight;
  const viewHeight = Math.min(height, totalHeight);
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const last = Math.min(count - 1, Math.ceil((scrollTop + viewHeight) / rowHeight) + overscan);

  const rows: ReactNode[] = [];
  for (let i = first; i <= last; i++) {
    rows.push(
      <div key={getKey(i)} className="absolute inset-x-0" role="listitem" style={{ top: i * rowHeight, height: rowHeight }}>
        {renderRow(i)}
      </div>,
    );
  }

  return (
    <div
      className={className}
      style={{ height: viewHeight, overflowY: 'auto', position: 'relative' }}
      onScroll={handleScroll}
      role="list"
      aria-label={ariaLabel}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>{rows}</div>
    </div>
  );
}
