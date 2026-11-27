import type { Layout } from '../types/block';
import {
  builderReducer,
  createInitialState,
  type BuilderAction,
  type BuilderState,
} from './builderReducer';

export interface BuilderStore {
  getState: () => BuilderState;
  dispatch: (action: BuilderAction) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Minimal external store. Components read slices of it through
 * useSyncExternalStore (see hooks/useBuilder.ts), so a block only re-renders
 * when its own object changes. Putting the layout in a Context value instead
 * would re-render every consumer on every change.
 */
export function createBuilderStore(initialLayout?: Layout): BuilderStore {
  let state = createInitialState(initialLayout);
  const listeners = new Set<() => void>();

  return {
    getState: () => state,
    dispatch(action) {
      const next = builderReducer(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
