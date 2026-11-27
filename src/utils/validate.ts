import { BLOCK_TYPES, type Block, type BlockType, type Layout } from '../types/block';
import { BLOCK_DEFINITIONS } from './blockDefinitions';
import { clampFrame, createId, MAX_BLOCKS } from './helpers';

export type ValidationResult =
  | { ok: true; layout: Layout; warnings: string[] }
  | { ok: false; error: string };

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBlockType(value: unknown): value is BlockType {
  return typeof value === 'string' && (BLOCK_TYPES as readonly string[]).includes(value);
}

/**
 * Rebuilds a block from scratch, copying only known fields. Nothing from the
 * input object is spread into the result, so unknown keys (including
 * "__proto__" / "constructor") are dropped.
 */
function readBlock(raw: unknown, index: number, seenIds: Set<string>, warnings: string[]): Block | null {
  if (!isPlainObject(raw)) {
    warnings.push(`Block ${index + 1}: not an object, skipped.`);
    return null;
  }
  if (!isBlockType(raw.type)) {
    warnings.push(`Block ${index + 1}: unknown type, skipped.`);
    return null;
  }
  const { x, y, w, h } = raw;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(w) || !isFiniteNumber(h)) {
    warnings.push(`Block ${index + 1}: invalid position or size, skipped.`);
    return null;
  }

  let id = typeof raw.id === 'string' && ID_PATTERN.test(raw.id) ? raw.id : '';
  if (!id || seenIds.has(id)) id = createId();
  seenIds.add(id);

  const frame = clampFrame({ x, y, w, h });
  const rawProps = isPlainObject(raw.props) ? raw.props : {};
  const def = BLOCK_DEFINITIONS[raw.type];
  const props = def.sanitize(rawProps);

  return { id, type: raw.type, ...frame, props } as Block;
}

export function validateLayout(input: unknown): ValidationResult {
  if (!isPlainObject(input)) {
    return { ok: false, error: 'Layout must be a JSON object.' };
  }
  if (input.version !== 1) {
    return { ok: false, error: 'Unsupported layout version.' };
  }
  if (!Array.isArray(input.blocks)) {
    return { ok: false, error: 'Layout is missing a "blocks" list.' };
  }
  if (input.blocks.length > MAX_BLOCKS) {
    return { ok: false, error: `Layout has too many blocks (max ${MAX_BLOCKS}).` };
  }

  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const blocks: Record<string, Block> = {};
  const order: string[] = [];

  input.blocks.forEach((raw, i) => {
    const block = readBlock(raw, i, seenIds, warnings);
    if (block) {
      blocks[block.id] = block;
      order.push(block.id);
    }
  });

  if (input.blocks.length > 0 && order.length === 0) {
    return { ok: false, error: 'None of the blocks in this file are valid.' };
  }

  return { ok: true, layout: { blocks, order }, warnings };
}
