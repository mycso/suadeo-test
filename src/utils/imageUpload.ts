import { IMAGE_MIME_TYPES, MAX_IMAGE_DATA_URL_LENGTH, sanitizeImageDataUrl } from './sanitize';

/** Bigger files are refused before we even try to decode them. */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
/** Longest side of a re-encoded upload, in pixels. */
const MAX_DIMENSION = 1600;
const QUALITIES = [0.85, 0.72, 0.6];

export type UploadResult = { ok: true; src: string; bytes: number } | { ok: false; error: string };

export const ACCEPTED_IMAGE_TYPES = IMAGE_MIME_TYPES.join(',');

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Approximate size of the image data a data URL holds. */
export function dataUrlBytes(src: string): number {
  const comma = src.indexOf(',');
  return Math.floor(((src.length - comma - 1) * 3) / 4);
}

function encode(img: HTMLImageElement, scale: number, type: 'image/webp' | 'image/jpeg', quality: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  if (type === 'image/jpeg') {
    // JPEG has no alpha: give transparent areas a white background, not black.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(type, quality);
}

/**
 * Turns an uploaded file into a data URL small enough to keep in the layout
 * (and therefore in localStorage and exported JSON).
 *
 * - only PNG / JPEG / GIF / WebP, and the file must actually decode as an image
 * - small images are kept byte for byte (so GIFs stay animated)
 * - anything else is scaled to at most 1600px and re-encoded as WebP (JPEG
 *   where the browser can't encode WebP), lowering quality and size until it fits
 */
export async function prepareImageUpload(file: File): Promise<UploadResult> {
  if (!(IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: 'Use a PNG, JPEG, GIF or WebP image.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `That image is over ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` };
  }

  let img: HTMLImageElement;
  try {
    img = await decode(file);
  } catch {
    return { ok: false, error: "That file couldn't be read as an image." };
  }

  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  if (longest <= MAX_DIMENSION) {
    const original = sanitizeImageDataUrl(await readAsDataUrl(file));
    if (original) return { ok: true, src: original, bytes: dataUrlBytes(original) };
  }

  let scale = Math.min(1, MAX_DIMENSION / longest);
  for (let attempt = 0; attempt < 4; attempt++) {
    for (const quality of QUALITIES) {
      let src = encode(img, scale, 'image/webp', quality);
      if (!src.startsWith('data:image/webp')) src = encode(img, scale, 'image/jpeg', quality);
      if (src.length <= MAX_IMAGE_DATA_URL_LENGTH) {
        const clean = sanitizeImageDataUrl(src);
        if (clean) return { ok: true, src: clean, bytes: dataUrlBytes(clean) };
      }
    }
    scale *= 0.7;
  }
  return { ok: false, error: "That image couldn't be made small enough to store. Try a smaller one." };
}
