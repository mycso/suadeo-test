import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

export interface DragInfo {
  dx: number;
  dy: number;
  clientX: number;
  clientY: number;
}

export interface PointerDragHandlers {
  /** Called once the pointer has moved past the threshold. */
  onStart?: (info: DragInfo) => void;
  /** Called at most once per animation frame while dragging. */
  onMove?: (info: DragInfo) => void;
  onEnd?: (info: DragInfo) => void;
  /** Escape, pointercancel or unmount. */
  onCancel?: () => void;
}

const THRESHOLD = 4;

/**
 * Small pointer-events drag helper (mouse, touch and pen). Returns a stable
 * onPointerDown handler.
 *
 * - pointer capture keeps events coming when the pointer leaves the element
 *   or the window, so a fast drag can't "drop" the block halfway
 * - moves are batched with requestAnimationFrame, so at most one update per
 *   frame however fast the pointer events arrive
 * - handlers are read from a ref, so callers don't need to memoize them
 */
export function usePointerDrag(handlers: PointerDragHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        handlersRef.current.onCancel?.();
      }
    },
    [],
  );

  return useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    // Ignore a second drag while one is already running.
    if (cleanupRef.current) return;

    const target = event.currentTarget;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let started = false;
    let frame = 0;
    let latest: DragInfo = { dx: 0, dy: 0, clientX: startX, clientY: startY };

    try {
      target.setPointerCapture(pointerId);
    } catch {
      // Can throw for synthetic events in tests, the window listeners below still work.
    }

    const read = (e: PointerEvent): DragInfo => ({
      dx: e.clientX - startX,
      dy: e.clientY - startY,
      clientX: e.clientX,
      clientY: e.clientY,
    });

    const flush = () => {
      frame = 0;
      handlersRef.current.onMove?.(latest);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      latest = read(e);
      if (!started) {
        if (Math.hypot(latest.dx, latest.dy) < THRESHOLD) return;
        started = true;
        handlersRef.current.onStart?.(latest);
      }
      if (!frame) frame = requestAnimationFrame(flush);
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const wasStarted = started;
      latest = read(e);
      cleanup();
      if (wasStarted) handlersRef.current.onEnd?.(latest);
    };

    const onCancel = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const wasStarted = started;
      cleanup();
      if (wasStarted) handlersRef.current.onCancel?.();
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const wasStarted = started;
      cleanup();
      if (wasStarted) handlersRef.current.onCancel?.();
    };

    function cleanup() {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      try {
        if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
      } catch {
        /* element may already be gone */
      }
      cleanupRef.current = null;
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    cleanupRef.current = cleanup;
  }, []);
}
