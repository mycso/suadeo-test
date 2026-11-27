import type { Block, Layout, SerializedLayout } from '../types/block';
import { GRID_COLUMNS, ROW_HEIGHT } from './helpers';
import { validateLayout, type ValidationResult } from './validate';

// Room for a layout with several uploaded (embedded) images.
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

// Explicit field list rather than spreading the block, so nothing that might
// get attached to a block at runtime (selection, drag state...) leaks out.
function toPlainBlock(block: Block): Block {
  const { id, type, x, y, w, h } = block;
  return { id, type, x, y, w, h, props: { ...block.props } } as Block;
}

export function toSerializable(layout: Layout): SerializedLayout {
  const blocks: Block[] = [];
  for (const id of layout.order) {
    const block = layout.blocks[id];
    if (block) blocks.push(toPlainBlock(block));
  }
  return { version: 1, grid: { columns: GRID_COLUMNS, rowHeight: ROW_HEIGHT }, blocks };
}

export function serializeLayout(layout: Layout, pretty = true): string {
  return JSON.stringify(toSerializable(layout), null, pretty ? 2 : undefined);
}

export function parseLayout(text: string): ValidationResult {
  // Rough byte check before parsing so a huge paste can't lock up the tab.
  if (text.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'File is too large (max 2 MB).' };
  }
  if (!text.trim()) {
    return { ok: false, error: 'File is empty.' };
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
  return validateLayout(data);
}
