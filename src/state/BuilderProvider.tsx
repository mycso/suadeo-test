import { createContext, useState, type ReactNode } from 'react';
import type { Layout } from '../types/block';
import { createBuilderStore, type BuilderStore } from './store';

export const BuilderStoreContext = createContext<BuilderStore | null>(null);

interface Props {
  initialLayout?: Layout;
  children: ReactNode;
}

export function BuilderProvider({ initialLayout, children }: Props) {
  // The store instance never changes, so the context value is stable and the
  // provider itself never causes re-renders.
  const [store] = useState(() => createBuilderStore(initialLayout));
  return <BuilderStoreContext.Provider value={store}>{children}</BuilderStoreContext.Provider>;
}
