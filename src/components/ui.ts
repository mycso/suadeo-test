// Shared Tailwind class recipes, so buttons, panels and inputs look the same
// everywhere without a component library.

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const btnBase =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition ' +
  'select-none disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'focus-visible:outline-accent';

export const btn = {
  base: btnBase,
  md: 'h-8 px-3 text-sm',
  sm: 'h-7 px-2.5 text-[13px]',
  icon: 'size-8',
  secondary: 'border border-line bg-white text-ink shadow-xs hover:enabled:border-line-strong hover:enabled:bg-slate-50',
  ghost: 'text-ink-muted hover:enabled:bg-slate-100 hover:enabled:text-ink',
  primary: 'bg-accent text-white shadow-xs hover:enabled:bg-accent-hover',
  danger: 'border border-red-200 bg-white text-red-600 hover:enabled:border-red-300 hover:enabled:bg-red-50',
};

export const panel = 'rounded-xl border border-line bg-white shadow-xs';

export const panelTitle = 'flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted';

export const segmentedGroup = 'inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-inset ring-line';

export function segmentedItem(active: boolean) {
  return cx(
    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium capitalize transition',
    'focus-visible:outline-2 focus-visible:outline-accent',
    active ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
  );
}

export const input =
  'w-full rounded-lg border border-line-strong bg-white px-2.5 py-1.5 text-sm text-ink shadow-xs transition ' +
  'placeholder:text-slate-400 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent-soft';

export const kbd =
  'inline-flex min-w-5 items-center justify-center rounded border border-line border-b-2 bg-white px-1 ' +
  'font-sans text-[11px] font-medium text-ink-muted';
