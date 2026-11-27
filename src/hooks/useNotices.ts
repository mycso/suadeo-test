import { useContext } from 'react';
import { NoticeApiContext, NoticeListContext } from '../state/NoticeProvider';

export function useNotify() {
  const api = useContext(NoticeApiContext);
  if (!api) throw new Error('useNotify must be used inside <NoticeProvider>');
  return api;
}

export function useNoticeList() {
  return useContext(NoticeListContext);
}
