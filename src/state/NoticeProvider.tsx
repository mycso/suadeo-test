import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type NoticeKind = 'success' | 'error' | 'warning' | 'info';

export interface Notice {
  id: number;
  kind: NoticeKind;
  message: string;
  details?: string[];
}

interface NoticeApi {
  notify: (kind: NoticeKind, message: string, details?: string[]) => void;
  dismiss: (id: number) => void;
}

export const NoticeApiContext = createContext<NoticeApi | null>(null);
export const NoticeListContext = createContext<Notice[]>([]);

const AUTO_DISMISS_MS: Record<NoticeKind, number | null> = {
  success: 3000,
  info: 4000,
  warning: 8000,
  error: null, // errors stay until dismissed
};

// Two contexts so components that only *send* notices (most of them) don't
// re-render when the list changes.
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setNotices((list) => list.filter((n) => n.id !== id));
  }, []);

  const notify = useCallback(
    (kind: NoticeKind, message: string, details?: string[]) => {
      const id = nextId.current++;
      // Keep the stack short so a burst of errors can't fill the screen.
      setNotices((list) => [...list.slice(-3), { id, kind, message, details }]);
      const ms = AUTO_DISMISS_MS[kind];
      if (ms) timers.current.set(id, setTimeout(() => dismiss(id), ms));
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const api = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <NoticeApiContext.Provider value={api}>
      <NoticeListContext.Provider value={notices}>{children}</NoticeListContext.Provider>
    </NoticeApiContext.Provider>
  );
}
