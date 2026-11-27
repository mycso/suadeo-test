import type { BuilderState } from './builderReducer';

// Selectors must return either primitives or references that already exist in
// the state, otherwise useSyncExternalStore would see a new value every time.

export const selectOrder = (s: BuilderState) => s.layout.order;
export const selectLayout = (s: BuilderState) => s.layout;
export const selectSelectedId = (s: BuilderState) => s.selectedId;
export const selectSelectedBlock = (s: BuilderState) =>
  s.selectedId ? (s.layout.blocks[s.selectedId] ?? null) : null;
export const selectBlockCount = (s: BuilderState) => s.layout.order.length;
export const selectCanUndo = (s: BuilderState) => s.past.length > 0;
export const selectCanRedo = (s: BuilderState) => s.future.length > 0;

/** Lowest row used by any block, drives the canvas height. */
export function selectBottomRow(s: BuilderState): number {
  let bottom = 0;
  for (const id of s.layout.order) {
    const b = s.layout.blocks[id];
    if (b && b.y + b.h > bottom) bottom = b.y + b.h;
  }
  return bottom;
}
