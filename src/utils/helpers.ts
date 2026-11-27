import type { Block, Frame } from '../types/block';

export const GRID_COLUMNS = 12;
export const ROW_HEIGHT = 24; // px per grid row
export const MAX_ROWS = 500;
export const MAX_BLOCKS = 2000;
export const MIN_CANVAS_ROWS = 24;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Keeps a frame on the board: inside the columns, below row 0, within MAX_ROWS. */
export function clampFrame(frame: Frame): Frame {
  const w = clamp(Math.round(frame.w), 1, GRID_COLUMNS);
  const h = clamp(Math.round(frame.h), 1, MAX_ROWS);
  return {
    w,
    h,
    x: clamp(Math.round(frame.x), 0, GRID_COLUMNS - w),
    y: clamp(Math.round(frame.y), 0, MAX_ROWS - h),
  };
}

export function framesEqual(a: Frame, b: Frame): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/** Top-to-bottom, left-to-right. Used for the stacked mobile layout and tab order. */
export function compareReadingOrder(a: Frame, b: Frame): number {
  return a.y - b.y || a.x - b.x;
}

/** First row below every existing block, used when a block is added by click. */
export function nextFreeRow(blocks: Iterable<Block>): number {
  let bottom = 0;
  for (const b of blocks) bottom = Math.max(bottom, b.y + b.h);
  return bottom;
}

/** Absolute position on the editor canvas. Horizontal values are percentages so the board stays fluid. */
export function frameToStyle(frame: Frame): { left: string; top: number; width: string; height: number } {
  return {
    left: `${(frame.x / GRID_COLUMNS) * 100}%`,
    width: `${(frame.w / GRID_COLUMNS) * 100}%`,
    top: frame.y * ROW_HEIGHT,
    height: frame.h * ROW_HEIGHT,
  };
}

/** Converts a pointer position into a grid cell on the given canvas element. */
export function pointToCell(canvas: HTMLElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const columnWidth = rect.width / GRID_COLUMNS;
  return {
    inside:
      clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom,
    x: Math.floor((clientX - rect.left) / columnWidth),
    y: Math.floor((clientY - rect.top) / ROW_HEIGHT),
  };
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}
