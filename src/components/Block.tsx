import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { BuilderState } from '../state/builderReducer';
import type { Frame } from '../types/block';
import { useBuilderActions, useBuilderSelector } from '../hooks/useBuilder';
import { usePointerDrag, type DragInfo } from '../hooks/usePointerDrag';
import { BLOCK_DEFINITIONS } from '../utils/blockDefinitions';
import { clamp, clampFrame, framesEqual, frameToStyle, GRID_COLUMNS, ROW_HEIGHT } from '../utils/helpers';
import { BlockContent, InlineTextEditor } from './BlockContent';

interface Props {
  id: string;
  /** Read lazily so a window resize doesn't have to re-render every block. */
  getColumnWidth: () => number;
}

type Interaction = 'move' | 'resize' | null;

function BlockView({ id, getColumnWidth }: Props) {
  const selectBlock = useCallback((s: BuilderState) => s.layout.blocks[id], [id]);
  const selectIsSelected = useCallback((s: BuilderState) => s.selectedId === id, [id]);
  const block = useBuilderSelector(selectBlock);
  const selected = useBuilderSelector(selectIsSelected);
  const actions = useBuilderActions();

  const elementRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<Frame | null>(null);
  const [interaction, setInteraction] = useState<Interaction>(null);
  // Snapped frame the block will land on. This is the only state that changes
  // during a drag, and only when the pointer crosses a grid cell, so a drag
  // re-renders this one block a handful of times and nothing else.
  const [target, setTarget] = useState<Frame | null>(null);
  // Inline text editing (text blocks only). Started by clicking a text block
  // that is already selected, double-clicking it, or pressing Enter on it.
  const [editing, setEditing] = useState(false);
  const wasSelectedOnDownRef = useRef(false);
  const draggedRef = useRef(false);

  useEffect(() => {
    if (!selected) setEditing(false);
  }, [selected]);

  const updateTarget = useCallback((next: Frame) => {
    setTarget((prev) => (prev && framesEqual(prev, next) ? prev : next));
  }, []);

  const reset = useCallback(() => {
    if (elementRef.current) elementRef.current.style.transform = '';
    startRef.current = null;
    setInteraction(null);
    setTarget(null);
  }, []);

  const movedFrame = (start: Frame, info: DragInfo): Frame => {
    const col = getColumnWidth() || 1;
    return clampFrame({
      ...start,
      x: start.x + Math.round(info.dx / col),
      y: start.y + Math.round(info.dy / ROW_HEIGHT),
    });
  };

  const resizedFrame = (start: Frame, info: DragInfo): Frame => {
    const col = getColumnWidth() || 1;
    return clampFrame({
      ...start,
      w: clamp(start.w + Math.round(info.dx / col), 1, GRID_COLUMNS - start.x),
      h: start.h + Math.round(info.dy / ROW_HEIGHT),
    });
  };

  const startMove = usePointerDrag({
    onStart: () => {
      if (!block) return;
      draggedRef.current = true;
      startRef.current = { x: block.x, y: block.y, w: block.w, h: block.h };
      setInteraction('move');
    },
    onMove: (info) => {
      const start = startRef.current;
      const el = elementRef.current;
      if (!start || !el) return;
      // The element follows the pointer through a transform written straight
      // to the DOM: no React render per pointer event. It is clamped so the
      // block can't be dragged visually off the board either.
      const col = getColumnWidth();
      const dx = clamp(info.dx, -start.x * col, (GRID_COLUMNS - start.x - start.w) * col);
      const dy = Math.max(info.dy, -start.y * ROW_HEIGHT);
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      updateTarget(movedFrame(start, info));
    },
    onEnd: (info) => {
      const start = startRef.current;
      reset();
      if (start) actions.setFrame(id, movedFrame(start, info));
    },
    onCancel: reset,
  });

  const startResize = usePointerDrag({
    onStart: () => {
      if (!block) return;
      startRef.current = { x: block.x, y: block.y, w: block.w, h: block.h };
      setInteraction('resize');
    },
    onMove: (info) => {
      if (startRef.current) updateTarget(resizedFrame(startRef.current, info));
    },
    onEnd: (info) => {
      const start = startRef.current;
      reset();
      if (start) actions.setFrame(id, resizedFrame(start, info));
    },
    onCancel: reset,
  });

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      wasSelectedOnDownRef.current = selected;
      draggedRef.current = false;
      actions.select(id);
      startMove(e);
    },
    [actions, id, selected, startMove],
  );

  const isText = block?.type === 'text';

  const handleClick = useCallback(() => {
    // A plain click (no drag) on a text block that was already selected.
    if (isText && wasSelectedOnDownRef.current && !draggedRef.current) setEditing(true);
  }, [isText]);

  const handleDoubleClick = useCallback(() => {
    if (isText) setEditing(true);
  }, [isText]);

  const handleTextChange = useCallback((text: string) => actions.updateProps(id, { text }), [actions, id]);

  const stopEditing = useCallback((keyboard: boolean) => {
    setEditing(false);
    // Hand focus back to the block so arrow keys / Delete work again. Not on
    // blur: focus has already gone wherever the user clicked.
    if (keyboard) elementRef.current?.focus();
  }, []);

  const handleResizeDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      startResize(e);
    },
    [startResize],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (e.key === 'Enter' && selected && isText) setEditing(true);
        else actions.select(id);
      }
    },
    [actions, id, selected, isText],
  );

  const frame = interaction === 'resize' && target ? target : block;
  const x = frame?.x ?? 0;
  const y = frame?.y ?? 0;
  const w = frame?.w ?? 1;
  const h = frame?.h ?? 1;
  const style = useMemo(() => frameToStyle({ x, y, w, h }), [x, y, w, h]);
  const targetStyle = useMemo(
    () => (interaction === 'move' && target ? frameToStyle(target) : null),
    [interaction, target],
  );

  // Can happen for one render between a block being removed and the canvas
  // dropping it from the list.
  if (!block) return null;

  const className = [
    'block',
    `block-${block.type}`,
    selected && 'is-selected',
    interaction && 'is-dragging',
    editing && 'is-editing',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {targetStyle && <div className="drop-target" style={targetStyle} aria-hidden />}
      <div
        ref={elementRef}
        className={className}
        style={style}
        data-block-id={id}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`${BLOCK_DEFINITIONS[block.type].label} block`}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      >
        {editing && block.type === 'text' ? (
          <InlineTextEditor props={block.props} onChange={handleTextChange} onDone={stopEditing} />
        ) : (
          <BlockContent block={block} interactive={false} />
        )}
        {selected && !interaction && (
          <div className={`block-label${block.y === 0 ? ' is-inside' : ''}`} aria-hidden>
            {BLOCK_DEFINITIONS[block.type].label}
            {isText && !editing && <span className="block-label-hint">· double-click to edit</span>}
            {editing && <span className="block-label-hint">· Esc to finish</span>}
          </div>
        )}
        {selected && !editing && (
          <div className="resize-handle" onPointerDown={handleResizeDown} aria-hidden title="Resize" />
        )}
      </div>
    </>
  );
}

export const Block = memo(BlockView);
