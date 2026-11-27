import { memo, useCallback, useRef, useState } from 'react';
import type { BuilderState } from '../state/builderReducer';
import type { Block } from '../types/block';
import { useBuilderActions, useBuilderSelector } from '../hooks/useBuilder';
import { usePointerDrag } from '../hooks/usePointerDrag';
import { selectOrder } from '../state/selectors';
import { BLOCK_DEFINITIONS } from '../utils/blockDefinitions';
import { clamp } from '../utils/helpers';
import { BlockIcon } from './BlockIcon';
import { Icon } from './Icon';
import { cx, panel, panelTitle } from './ui';
import { VirtualList } from './VirtualList';

const ROW_HEIGHT = 36;
const MAX_HEIGHT = 288;

function describe(block: Block): string {
  switch (block.type) {
    case 'text':
      return block.props.text.slice(0, 40) || 'Empty text';
    case 'button':
      return block.props.label || 'Button';
    case 'image':
      return block.props.alt || 'Image';
    case 'container':
      return 'Container';
  }
}

interface RowProps {
  id: string;
  index: number;
  dropHint: 'above' | 'below' | null;
  dragging: boolean;
  onDragStart: (index: number) => void;
  onDragMove: (index: number, dy: number) => void;
  onDragEnd: () => void;
  onDragCancel: () => void;
}

const LayerRow = memo(function LayerRow({
  id,
  index,
  dropHint,
  dragging,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: RowProps) {
  const selectBlock = useCallback((s: BuilderState) => s.layout.blocks[id], [id]);
  const selectIsSelected = useCallback((s: BuilderState) => s.selectedId === id, [id]);
  const block = useBuilderSelector(selectBlock);
  const selected = useBuilderSelector(selectIsSelected);
  const actions = useBuilderActions();

  const startDrag = usePointerDrag({
    onStart: () => onDragStart(index),
    onMove: ({ dy }) => onDragMove(index, dy),
    onEnd: onDragEnd,
    onCancel: onDragCancel,
  });

  if (!block) return null;

  const name = describe(block);
  const typeLabel = BLOCK_DEFINITIONS[block.type].label;
  const className = cx(
    'layer-row group relative flex h-full items-center rounded-lg px-1 transition-colors',
    selected ? 'bg-accent-soft text-accent' : 'hover:bg-slate-50',
    dragging && 'opacity-50',
    dropHint && `drop-${dropHint}`,
  );

  return (
    <div className={className}>
      <span
        className="cursor-grab touch-none select-none rounded p-1 text-slate-300 transition group-hover:text-ink-muted active:cursor-grabbing"
        onPointerDown={startDrag}
        title="Drag to reorder"
        aria-hidden
      >
        <Icon name="grip" size={14} />
      </span>
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => actions.select(id)}
        aria-pressed={selected}
      >
        <span className={selected ? 'text-accent' : 'text-ink-muted'}>
          <BlockIcon type={block.type} />
        </span>
        <span className={cx('min-w-0 flex-1 truncate', selected ? 'font-medium text-accent' : 'text-ink')}>{name}</span>
        {typeLabel !== name && (
          <span className={cx('text-[11px]', selected ? 'text-accent/70' : 'text-ink-muted')}>{typeLabel}</span>
        )}
      </button>
    </div>
  );
});

/**
 * Stacking order of blocks, top of the list = front. Rows can be dragged to
 * reorder. The list is virtualised because it grows with the layout.
 */
export function LayersPanel() {
  const order = useBuilderSelector(selectOrder);
  const actions = useBuilderActions();
  const count = order.length;
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);

  // Handlers read the latest order through a ref so they stay referentially
  // stable and the memoised rows don't re-render because of them.
  const orderRef = useRef(order);
  orderRef.current = order;
  const dragRef = useRef(drag);
  dragRef.current = drag;

  // The list shows front-most first, `order` is back-to-front.
  const idAt = useCallback((listIndex: number) => {
    const o = orderRef.current;
    return o[o.length - 1 - listIndex] ?? '';
  }, []);

  const onDragStart = useCallback((index: number) => setDrag({ from: index, over: index }), []);

  const onDragMove = useCallback((index: number, dy: number) => {
    const over = clamp(index + Math.round(dy / ROW_HEIGHT), 0, orderRef.current.length - 1);
    setDrag((d) => (d && d.over === over ? d : { from: index, over }));
  }, []);

  const onDragEnd = useCallback(() => {
    const d = dragRef.current;
    setDrag(null);
    if (!d || d.from === d.over) return;
    const id = idAt(d.from);
    actions.reorder(id, orderRef.current.length - 1 - d.over);
  }, [actions, idAt]);

  const onDragCancel = useCallback(() => setDrag(null), []);

  const renderRow = useCallback(
    (i: number) => {
      let hint: RowProps['dropHint'] = null;
      if (drag && drag.over === i && drag.from !== i) hint = drag.over < drag.from ? 'above' : 'below';
      return (
        <LayerRow
          id={idAt(i)}
          index={i}
          dropHint={hint}
          dragging={drag?.from === i}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onDragCancel={onDragCancel}
        />
      );
    },
    // `order` is listed so rows are re-read after a reorder.
    [drag, idAt, onDragStart, onDragMove, onDragEnd, onDragCancel, order],
  );

  return (
    <section className={cx(panel, 'p-3')} aria-labelledby="layers-title">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="layers-title" className={panelTitle}>
          Layers
          <span className="rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-semibold tabular-nums text-ink-muted">{count}</span>
        </h2>
        {count > 1 && <span className="text-[11px] text-ink-muted">Top = front</span>}
      </div>
      {count === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-ink-muted">
          Blocks you add show up here.
        </p>
      ) : (
        <VirtualList
          className="-mx-1"
          count={count}
          rowHeight={ROW_HEIGHT}
          height={MAX_HEIGHT}
          renderRow={renderRow}
          getKey={idAt}
          ariaLabel="Layers"
        />
      )}
    </section>
  );
}
