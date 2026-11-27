import { BLOCK_TYPES, type Block, type Layout } from '../types/block';
import { applyPropsPatch, createBlock } from './blockDefinitions';
import { GRID_COLUMNS } from './helpers';

/**
 * Generates a large layout for profiling drag performance. Only used by the
 * dev-only "stress test" button, never as real data.
 */
export function generateStressLayout(count: number): Layout {
  const blocks: Record<string, Block> = {};
  const order: string[] = [];
  const perRow = 4;
  const w = GRID_COLUMNS / perRow;

  for (let i = 0; i < count; i++) {
    const type = BLOCK_TYPES[i % BLOCK_TYPES.length] ?? 'text';
    let block = createBlock(type, { x: (i % perRow) * w, y: Math.floor(i / perRow) * 4 });
    block = { ...block, w, h: 3 };
    if (block.type === 'text') block = applyPropsPatch(block, { text: `Block ${i + 1}` });
    if (block.type === 'button') block = applyPropsPatch(block, { label: `Button ${i + 1}` });
    blocks[block.id] = block;
    order.push(block.id);
  }
  return { blocks, order };
}
