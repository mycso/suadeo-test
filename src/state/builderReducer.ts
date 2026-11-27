import type { Block, Frame, Layout } from '../types/block';
import { applyPropsPatch } from '../utils/blockDefinitions';
import { clamp, clampFrame, framesEqual, MAX_BLOCKS } from '../utils/helpers';

export const HISTORY_LIMIT = 100;
/** Property edits to the same field within this window become one undo step. */
export const COALESCE_MS = 800;

export interface BuilderState {
  layout: Layout;
  selectedId: string | null;
  past: Layout[];
  future: Layout[];
  lastEdit: { key: string; at: number } | null;
}

export type BuilderAction =
  | { type: 'add'; block: Block }
  | { type: 'setFrame'; id: string; frame: Frame }
  | { type: 'updateProps'; id: string; patch: Record<string, unknown>; at: number }
  | { type: 'remove'; id: string }
  | { type: 'duplicate'; id: string; newId: string }
  | { type: 'reorder'; id: string; toIndex: number }
  | { type: 'select'; id: string | null }
  | { type: 'load'; layout: Layout }
  | { type: 'clear' }
  | { type: 'undo' }
  | { type: 'redo' };

export const emptyLayout: Layout = { blocks: {}, order: [] };

export function createInitialState(layout: Layout = emptyLayout): BuilderState {
  return { layout, selectedId: null, past: [], future: [], lastEdit: null };
}

/**
 * Records `layout` as the new present. Layouts are immutable and structurally
 * shared, so keeping snapshots in history is cheap: each entry only owns the
 * objects that actually changed.
 */
function commit(
  state: BuilderState,
  layout: Layout,
  edit: { key: string; at: number } | null = null,
): BuilderState {
  const merge =
    edit !== null &&
    state.lastEdit !== null &&
    state.lastEdit.key === edit.key &&
    edit.at - state.lastEdit.at < COALESCE_MS;

  const past = merge ? state.past : [...state.past, state.layout].slice(-HISTORY_LIMIT);
  return { ...state, layout, past, future: [], lastEdit: edit };
}

function replaceBlock(layout: Layout, block: Block): Layout {
  return { ...layout, blocks: { ...layout.blocks, [block.id]: block } };
}

function existingId(layout: Layout, id: string | null): string | null {
  return id !== null && layout.blocks[id] ? id : null;
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  const { layout } = state;

  switch (action.type) {
    case 'add': {
      if (layout.order.length >= MAX_BLOCKS || layout.blocks[action.block.id]) return state;
      const block = { ...action.block, ...clampFrame(action.block) };
      const next: Layout = {
        blocks: { ...layout.blocks, [block.id]: block },
        order: [...layout.order, block.id],
      };
      return { ...commit(state, next), selectedId: block.id };
    }

    case 'setFrame': {
      const block = layout.blocks[action.id];
      if (!block) return state;
      const frame = clampFrame(action.frame);
      if (framesEqual(block, frame)) return state;
      return commit(state, replaceBlock(layout, { ...block, ...frame }));
    }

    case 'updateProps': {
      const block = layout.blocks[action.id];
      if (!block) return state;
      const updated = applyPropsPatch(block, action.patch);
      const key = `${action.id}:${Object.keys(action.patch).sort().join(',')}`;
      return commit(state, replaceBlock(layout, updated), { key, at: action.at });
    }

    case 'remove': {
      if (!layout.blocks[action.id]) return state;
      const blocks = { ...layout.blocks };
      delete blocks[action.id];
      const next: Layout = { blocks, order: layout.order.filter((id) => id !== action.id) };
      return {
        ...commit(state, next),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    }

    case 'duplicate': {
      const source = layout.blocks[action.id];
      if (!source || layout.order.length >= MAX_BLOCKS || layout.blocks[action.newId]) return state;
      const copy = {
        ...source,
        ...clampFrame({ ...source, x: source.x + 1, y: source.y + 1 }),
        id: action.newId,
        props: { ...source.props },
      } as Block;
      const next: Layout = {
        blocks: { ...layout.blocks, [copy.id]: copy },
        order: [...layout.order, copy.id],
      };
      return { ...commit(state, next), selectedId: copy.id };
    }

    case 'reorder': {
      const from = layout.order.indexOf(action.id);
      if (from === -1) return state;
      const to = clamp(Math.round(action.toIndex), 0, layout.order.length - 1);
      if (from === to) return state;
      const order = layout.order.slice();
      order.splice(from, 1);
      order.splice(to, 0, action.id);
      return commit(state, { ...layout, order });
    }

    case 'select': {
      const id = existingId(layout, action.id);
      return id === state.selectedId ? state : { ...state, selectedId: id };
    }

    case 'load':
      return { ...commit(state, action.layout), selectedId: null };

    case 'clear':
      if (layout.order.length === 0) return state;
      return { ...commit(state, emptyLayout), selectedId: null };

    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        layout: previous,
        past: state.past.slice(0, -1),
        future: [layout, ...state.future],
        selectedId: existingId(previous, state.selectedId),
        lastEdit: null,
      };
    }

    case 'redo': {
      const [next, ...future] = state.future;
      if (!next) return state;
      return {
        layout: next,
        past: [...state.past, layout],
        future,
        selectedId: existingId(next, state.selectedId),
        lastEdit: null,
      };
    }

    default:
      return state;
  }
}
