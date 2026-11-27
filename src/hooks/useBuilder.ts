import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import type { BlockType, Frame, Layout } from '../types/block';
import type { BuilderState } from '../state/builderReducer';
import { BuilderStoreContext } from '../state/BuilderProvider';
import type { BuilderStore } from '../state/store';
import { applyPropsPatch, createBlock } from '../utils/blockDefinitions';
import { createId, nextFreeRow } from '../utils/helpers';

export function useBuilderStore(): BuilderStore {
  const store = useContext(BuilderStoreContext);
  if (!store) throw new Error('useBuilderStore must be used inside <BuilderProvider>');
  return store;
}

/**
 * Subscribes to one slice of builder state. The component only re-renders
 * when the selected value changes (compared with Object.is), so the selector
 * must return a primitive or an existing reference from the state.
 */
export function useBuilderSelector<T>(selector: (state: BuilderState) => T): T {
  const store = useBuilderStore();
  const getSnapshot = useCallback(() => selector(store.getState()), [store, selector]);
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

export type BuilderActions = ReturnType<typeof createActions>;

function createActions(store: BuilderStore) {
  const { dispatch, getState } = store;
  return {
    /** Adds a block (optionally with initial props, sanitized as usual) in one undo step. */
    addBlock(type: BlockType, position?: Pick<Frame, 'x' | 'y'>, props?: Record<string, unknown>): string {
      const { layout } = getState();
      const pos = position ?? { x: 0, y: nextFreeRow(Object.values(layout.blocks)) };
      let block = createBlock(type, pos);
      if (props) block = applyPropsPatch(block, props);
      dispatch({ type: 'add', block });
      return block.id;
    },
    setFrame(id: string, frame: Frame) {
      dispatch({ type: 'setFrame', id, frame });
    },
    nudge(id: string, dx: number, dy: number) {
      const block = getState().layout.blocks[id];
      if (block) dispatch({ type: 'setFrame', id, frame: { ...block, x: block.x + dx, y: block.y + dy } });
    },
    updateProps(id: string, patch: Record<string, unknown>) {
      dispatch({ type: 'updateProps', id, patch, at: Date.now() });
    },
    remove(id: string) {
      dispatch({ type: 'remove', id });
    },
    duplicate(id: string) {
      dispatch({ type: 'duplicate', id, newId: createId() });
    },
    reorder(id: string, toIndex: number) {
      dispatch({ type: 'reorder', id, toIndex });
    },
    bringToFront(id: string) {
      dispatch({ type: 'reorder', id, toIndex: getState().layout.order.length - 1 });
    },
    sendToBack(id: string) {
      dispatch({ type: 'reorder', id, toIndex: 0 });
    },
    select(id: string | null) {
      dispatch({ type: 'select', id });
    },
    load(layout: Layout) {
      dispatch({ type: 'load', layout });
    },
    clear() {
      dispatch({ type: 'clear' });
    },
    undo() {
      dispatch({ type: 'undo' });
    },
    redo() {
      dispatch({ type: 'redo' });
    },
  };
}

/** Action creators bound to the store. The object is stable for the store's lifetime. */
export function useBuilderActions(): BuilderActions {
  const store = useBuilderStore();
  return useMemo(() => createActions(store), [store]);
}
