import { useId, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent } from 'react';
import { ACCEPTED_IMAGE_TYPES, dataUrlBytes, prepareImageUpload } from '../utils/imageUpload';
import { IMAGE_PROTOCOLS, isDataUrl, sanitizeUrl } from '../utils/sanitize';
import { UrlField } from './fields';
import { Icon } from './Icon';
import { btn, cx } from './ui';

const sanitizeImageUrl = (raw: string) => sanitizeUrl(raw, IMAGE_PROTOCOLS);

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** First image file in a drop or paste, if any. */
export function firstImageFile(list: FileList | null | undefined): File | null {
  if (!list) return null;
  for (const file of Array.from(list)) {
    if (file.type.startsWith('image/')) return file;
  }
  return list[0] ?? null;
}

interface Props {
  value: string;
  onChange: (src: string) => void;
}

/**
 * Image source picker: upload (browse, drag a file in, or paste) or an
 * http(s) URL. Uploads are stored in the layout as a compressed data URL.
 */
export function ImageSourceField({ value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [previewFailed, setPreviewFailed] = useState<string | null>(null);

  const uploaded = isDataUrl(value);

  const upload = async (file: File | null) => {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await prepareImageUpload(file);
      if (result.ok) onChange(result.src);
      else setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    // Reset so choosing the same file again still fires a change event.
    e.target.value = '';
    void upload(file);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragOver(false);
    void upload(firstImageFile(e.dataTransfer.files));
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  };

  const handlePaste = (e: ClipboardEvent<HTMLElement>) => {
    const file = firstImageFile(e.clipboardData.files);
    if (!file) return;
    e.preventDefault();
    void upload(file);
  };

  return (
    <div className="mb-3 flex flex-col gap-2">
      <span className="text-xs font-medium text-ink-muted">Image</span>

      {value && (
        <div className="flex items-center gap-3 rounded-lg border border-line bg-slate-50 p-2">
          {previewFailed === value ? (
            <span className="grid size-12 shrink-0 place-items-center rounded-md bg-slate-200 text-ink-muted" aria-hidden>
              <Icon name="alert" size={16} />
            </span>
          ) : (
            <img
              src={value}
              alt=""
              className="size-12 shrink-0 rounded-md bg-white object-cover ring-1 ring-line"
              referrerPolicy="no-referrer"
              onError={() => setPreviewFailed(value)}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{uploaded ? 'Uploaded image' : 'Linked image'}</p>
            <p className="truncate text-[11px] text-ink-muted" title={uploaded ? undefined : value}>
              {uploaded ? `${formatBytes(dataUrlBytes(value))} · saved with the layout` : value}
            </p>
          </div>
          <button
            type="button"
            className={cx(btn.base, 'size-7 text-ink-muted hover:bg-white hover:text-red-600')}
            onClick={() => {
              setError(null);
              onChange('');
            }}
            aria-label="Remove image"
            title="Remove image"
          >
            <Icon name="trash" size={14} />
          </button>
        </div>
      )}

      <button
        type="button"
        className={cx(
          'flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-3 py-4 text-center transition',
          'focus-visible:outline-2 focus-visible:outline-accent',
          dragOver ? 'border-accent bg-accent-soft' : 'border-line-strong bg-white hover:border-accent/60 hover:bg-slate-50',
          busy && 'cursor-progress opacity-70',
        )}
        onClick={() => inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onPaste={handlePaste}
        disabled={busy}
        aria-describedby={error ? errorId : undefined}
      >
        {busy ? (
          <span className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-accent" aria-hidden />
        ) : (
          <Icon name="upload" size={18} className="text-accent" />
        )}
        <span className="text-[13px] font-medium text-ink">
          {busy ? 'Processing…' : value ? 'Replace image' : 'Upload image'}
        </span>
        <span className="text-[11px] text-ink-muted">Click, drop or paste · PNG, JPEG, GIF, WebP</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        hidden
        onChange={handleFile}
        data-testid="image-upload-input"
      />
      {error && (
        <span id={errorId} className="text-xs text-red-600" role="alert">
          {error}
        </span>
      )}

      <div className="flex items-center gap-2 text-[11px] text-ink-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        or use a URL
        <span className="h-px flex-1 bg-line" />
      </div>
      <UrlField
        label="Image URL"
        value={uploaded ? '' : value}
        placeholder="https://..."
        sanitize={sanitizeImageUrl}
        onChange={onChange}
      />
    </div>
  );
}
