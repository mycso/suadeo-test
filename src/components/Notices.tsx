import { useNoticeList, useNotify } from '../hooks/useNotices';
import type { NoticeKind } from '../state/NoticeProvider';
import { Icon, type IconName } from './Icon';
import { cx } from './ui';

const KIND_STYLE: Record<NoticeKind, { icon: IconName; tone: string }> = {
  success: { icon: 'check', tone: 'bg-emerald-50 text-emerald-600' },
  error: { icon: 'alert', tone: 'bg-red-50 text-red-600' },
  warning: { icon: 'alert', tone: 'bg-amber-50 text-amber-600' },
  info: { icon: 'info', tone: 'bg-accent-soft text-accent' },
};

export function Notices() {
  const notices = useNoticeList();
  const { dismiss } = useNotify();

  if (notices.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      {notices.map((n) => {
        const kind = KIND_STYLE[n.kind];
        return (
          <div
            key={n.id}
            className="flex animate-toast-in gap-3 rounded-xl border border-line bg-white p-3 shadow-xl shadow-slate-900/10"
            role={n.kind === 'error' ? 'alert' : 'status'}
          >
            <span className={cx('grid size-7 shrink-0 place-items-center rounded-full', kind.tone)} aria-hidden>
              <Icon name={kind.icon} size={15} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="font-medium text-ink">{n.message}</p>
              {n.details && n.details.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs text-ink-muted">
                  {n.details.slice(0, 5).map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                  {n.details.length > 5 && <li>…and {n.details.length - 5} more</li>}
                </ul>
              )}
            </div>
            <button
              type="button"
              className="grid size-7 shrink-0 place-items-center rounded-md text-ink-muted transition hover:bg-slate-100 hover:text-ink"
              onClick={() => dismiss(n.id)}
              aria-label="Dismiss"
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
