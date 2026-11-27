import { useEffect, useId, useState, type ChangeEvent, type ReactNode } from 'react';
import { cx, input, segmentedGroup, segmentedItem } from './ui';

const fieldClass = 'mb-3 flex min-w-0 flex-col gap-1.5 last:mb-0';
const labelClass = 'text-xs font-medium text-ink-muted';

interface FieldProps<T> {
  label: string;
  value: T;
  onChange: (value: T) => void;
}

function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint}
    </div>
  );
}

export function TextField({ label, value, onChange, maxLength }: FieldProps<string> & { maxLength: number }) {
  const id = useId();
  return (
    <Field id={id} label={label}>
      <input
        id={id}
        className={input}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function TextAreaField({ label, value, onChange, maxLength }: FieldProps<string> & { maxLength: number }) {
  const id = useId();
  return (
    <Field
      id={id}
      label={label}
      hint={
        <span className={cx('self-end text-[11px] tabular-nums', value.length >= maxLength ? 'text-red-600' : 'text-ink-muted')}>
          {value.length}/{maxLength}
        </span>
      }
    >
      <textarea
        id={id}
        className={cx(input, 'resize-y leading-relaxed')}
        rows={4}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/**
 * Keeps a local draft so the user can clear the box or type "-" without the
 * value snapping back, and only reports finite numbers. The draft re-syncs
 * when the value changes from outside (e.g. the block is dragged).
 */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
}: FieldProps<number> & { min: number; max: number }) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setDraft(e.target.value);
    const n = Number(e.target.value);
    if (e.target.value !== '' && Number.isFinite(n)) onChange(n);
  };

  return (
    <Field id={id} label={label}>
      <input
        id={id}
        className={input}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        onChange={handleChange}
        onBlur={() => setDraft(String(value))}
      />
    </Field>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  allowTransparent = false,
}: FieldProps<string> & { allowTransparent?: boolean }) {
  const id = useId();
  const transparent = value === 'transparent';
  const [lastColor, setLastColor] = useState(transparent ? '#ffffff' : value);

  useEffect(() => {
    if (value !== 'transparent') setLastColor(value);
  }, [value]);

  // <input type="color"> only understands #rrggbb.
  const hex = lastColor.length === 4 ? `#${[...lastColor.slice(1)].map((c) => c + c).join('')}` : lastColor;

  return (
    <Field id={id} label={label}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={id}
          type="color"
          className="h-8 w-9 cursor-pointer rounded-md border border-line-strong bg-white p-0.5 disabled:cursor-not-allowed disabled:opacity-40"
          value={hex}
          disabled={transparent}
          onChange={(e) => onChange(e.target.value)}
        />
        <code className="font-mono text-[11px] text-ink-muted">{value}</code>
        {allowTransparent && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={transparent}
              onChange={(e) => onChange(e.target.checked ? 'transparent' : lastColor)}
            />
            None
          </label>
        )}
      </div>
    </Field>
  );
}

export function SegmentedField<T extends string>({
  label,
  value,
  onChange,
  options,
}: FieldProps<T> & { options: readonly T[] }) {
  const id = useId();
  return (
    <div className={fieldClass} role="group" aria-labelledby={id}>
      <span id={id} className={labelClass}>
        {label}
      </span>
      <div className={cx(segmentedGroup, 'flex')}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={cx(segmentedItem(option === value), 'flex-1 justify-center')}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CheckboxField({ label, value, onChange }: FieldProps<boolean>) {
  return (
    <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" className="size-4 rounded accent-accent" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/**
 * URL input with a local draft. The value is only sent to the store once it
 * passes the given sanitizer (on blur or Enter); anything else shows an error
 * and leaves the stored URL untouched.
 */
export function UrlField({
  label,
  value,
  onChange,
  sanitize,
  placeholder,
}: FieldProps<string> & { sanitize: (raw: string) => string; placeholder?: string }) {
  const id = useId();
  const errorId = useId();
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value]);

  const commit = () => {
    const raw = draft.trim();
    if (raw === '') {
      setError(null);
      if (value !== '') onChange('');
      return;
    }
    const clean = sanitize(raw);
    if (!clean) {
      setError('Enter a full http(s) URL, e.g. https://example.com');
      return;
    }
    setError(null);
    setDraft(clean);
    if (clean !== value) onChange(clean);
  };

  return (
    <Field
      id={id}
      label={label}
      hint={
        error && (
          <span id={errorId} className="text-xs text-red-600" role="alert">
            {error}
          </span>
        )
      }
    >
      <input
        id={id}
        className={cx(input, error && 'border-red-400 focus:border-red-500 focus:ring-red-100')}
        type="url"
        inputMode="url"
        spellCheck={false}
        autoComplete="off"
        placeholder={placeholder}
        value={draft}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
    </Field>
  );
}
