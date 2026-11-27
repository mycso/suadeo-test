import { memo, useCallback, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { BlockType } from '../types/block';
import { useBuilderActions } from '../hooks/useBuilder';
import { usePointerDrag } from '../hooks/usePointerDrag';
import { BLOCK_DEFINITIONS, PALETTE_ITEMS } from '../utils/blockDefinitions';
import { pointToCell } from '../utils/helpers';
import { BlockIcon } from './BlockIcon';
import { cx, panel, panelTitle } from './ui';

interface PaletteProps {
  canvasRef: RefObject<HTMLDivElement>;
}

interface ItemProps {
  type: BlockType;
  canvasRef: RefObject<HTMLDivElement>;
  onAdd: (type: BlockType) => void;
}

const ghostTransform = (x: number, y: number) => `translate3d(${x + 10}px, ${y + 10}px, 0)`;

const PaletteItem = memo(function PaletteItem({ type, canvasRef, onAdd }: ItemProps) {
  const def = BLOCK_DEFINITIONS[type];
  const actions = useBuilderActions();
  const ghostRef = useRef<HTMLDivElement>(null);
  const ghostPosRef = useRef('');
  const [dragging, setDragging] = useState(false);
  // The click event that follows a drag shouldn't also add a block.
  const justDraggedRef = useRef(false);

  const setOver = (over: boolean) => canvasRef.current?.classList.toggle('is-drop-target', over);

  const startDrag = usePointerDrag({
    onStart: ({ clientX, clientY }) => {
      ghostPosRef.current = ghostTransform(clientX, clientY);
      justDraggedRef.current = true;
      setDragging(true);
    },
    onMove: ({ clientX, clientY }) => {
      // Ghost position goes straight to the DOM, no re-render per frame.
      ghostPosRef.current = ghostTransform(clientX, clientY);
      if (ghostRef.current) ghostRef.current.style.transform = ghostPosRef.current;
      const canvas = canvasRef.current;
      setOver(!!canvas && pointToCell(canvas, clientX, clientY).inside);
    },
    onEnd: ({ clientX, clientY }) => {
      setDragging(false);
      setOver(false);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const cell = pointToCell(canvas, clientX, clientY);
      // Dropping outside the board cancels the add.
      if (cell.inside) actions.addBlock(type, { x: cell.x, y: cell.y });
    },
    onCancel: () => {
      setDragging(false);
      setOver(false);
    },
  });

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      justDraggedRef.current = false;
      startDrag(e);
    },
    [startDrag],
  );

  const handleClick = useCallback(() => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    onAdd(type);
  }, [onAdd, type]);

  return (
    <li>
      <button
        type="button"
        className={cx(
          'group flex w-full cursor-grab touch-none select-none items-center gap-3 rounded-lg border border-line bg-white p-2 text-left transition',
          'hover:-translate-y-px hover:border-accent/50 hover:shadow-md hover:shadow-accent/5 active:cursor-grabbing',
          'focus-visible:outline-2 focus-visible:outline-accent',
          dragging && 'opacity-50',
        )}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        title={`Drag onto the canvas, or click to add a ${def.label.toLowerCase()} block`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-slate-100 text-ink-muted transition group-hover:bg-accent-soft group-hover:text-accent">
          <BlockIcon type={type} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-ink">{def.label}</span>
          <span className="hidden truncate text-xs text-ink-muted md:block">{def.description}</span>
        </span>
        <span className="ml-auto hidden text-lg leading-none text-slate-300 transition group-hover:text-accent md:block" aria-hidden>
          +
        </span>
      </button>
      {dragging && (
        <div
          ref={ghostRef}
          className="pointer-events-none fixed top-0 left-0 z-[100] flex items-center gap-2 rounded-lg border border-accent bg-white px-3 py-1.5 font-medium text-accent shadow-xl will-change-transform"
          style={{ transform: ghostPosRef.current }}
          aria-hidden
        >
          <BlockIcon type={type} /> {def.label}
        </div>
      )}
    </li>
  );
});

export function Palette({ canvasRef }: PaletteProps) {
  const actions = useBuilderActions();
  const handleAdd = useCallback((type: BlockType) => actions.addBlock(type), [actions]);

  return (
    <section className={cx(panel, 'p-3')} aria-labelledby="palette-title">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 id="palette-title" className={panelTitle}>
          Blocks
        </h2>
        <span className="text-[11px] text-ink-muted">Click or drag</span>
      </div>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-1">
        {PALETTE_ITEMS.map((item) => (
          <PaletteItem key={item.type} type={item.type} canvasRef={canvasRef} onAdd={handleAdd} />
        ))}
      </ul>
    </section>
  );
}
