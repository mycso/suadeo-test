// Small, explicit sanitizers. Everything that ends up in the layout goes
// through one of these, whether it came from the properties panel or an import.

// C0 control characters except tab and newline, plus DEL and the bidi
// override characters that can be used to disguise text.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(UNSAFE_CHARS, '').slice(0, maxLength);
}

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * Only hex colours or "transparent". Anything else (url(), expression(),
 * var(), stray semicolons...) falls back, so a colour field can never be used
 * to smuggle extra CSS.
 */
export function sanitizeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'transparent' || HEX_COLOR.test(v)) return v;
  return fallback;
}

export function sanitizeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function sanitizeEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

const MAX_URL_LENGTH = 2048;

/**
 * Returns a normalised absolute URL if the protocol is allowed, otherwise ''.
 * Relative URLs are rejected on purpose: the exported layout may be rendered
 * on a different origin.
 */
export function sanitizeUrl(value: unknown, allowedProtocols: readonly string[] = ['https:', 'http:']): string {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw || raw.length > MAX_URL_LENGTH) return '';

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return '';
  }

  if (!allowedProtocols.includes(url.protocol)) return '';
  if (url.username || url.password) return '';
  return url.href;
}

export const LINK_PROTOCOLS = ['https:', 'http:', 'mailto:'] as const;
export const IMAGE_PROTOCOLS = ['https:', 'http:'] as const;

/** Raster formats an uploaded image may use. SVG is left out on purpose: it
 *  can carry script, and the exported layout may be rendered somewhere else. */
export const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;

/** ~512 KB of image data once base64 is decoded. Keeps a few uploads within
 *  the ~5 MB localStorage quota. */
export const MAX_IMAGE_DATA_URL_LENGTH = 700_000;

const IMAGE_DATA_URL = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/**
 * Accepts only a base64 data URL of one of the allowed raster types, with no
 * extra parameters, and returns it unchanged; anything else gives ''.
 */
export function sanitizeImageDataUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  if (value.length > MAX_IMAGE_DATA_URL_LENGTH) return '';
  const match = IMAGE_DATA_URL.exec(value);
  if (!match || (match[2] ?? '').length % 4 !== 0) return '';
  return value;
}

/** Image `src`: an uploaded image (data URL) or an http(s) URL. */
export function sanitizeImageSrc(value: unknown): string {
  if (typeof value === 'string' && value.startsWith('data:')) return sanitizeImageDataUrl(value);
  return sanitizeUrl(value, IMAGE_PROTOCOLS);
}

export function isDataUrl(src: string): boolean {
  return src.startsWith('data:');
}
