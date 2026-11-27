import type { Layout } from '../types/block';
import { parseLayout, serializeLayout } from '../utils/serialize';
import type { ValidationResult } from '../utils/validate';

const STORAGE_KEY = 'dnd-builder:layout';

export function saveToStorage(layout: Layout): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, serializeLayout(layout, false));
    return true;
  } catch {
    // Quota exceeded or storage disabled (e.g. some private modes).
    return false;
  }
}

/** Returns null when nothing has been saved yet. */
export function loadFromStorage(): ValidationResult | null {
  let text: string | null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (text === null) return null;
  // Storage is just as untrusted as an imported file (extensions, devtools,
  // older app versions), so it goes through the same validation.
  return parseLayout(text);
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function downloadLayout(layout: Layout, filename = 'layout.json'): void {
  const blob = new Blob([serializeLayout(layout)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsText(file);
  });
}
