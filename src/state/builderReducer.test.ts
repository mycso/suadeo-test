import { createBlock } from '../utils/blockDefinitions';
import { builderReducer, COALESCE_MS, createInitialState, type BuilderAction, type BuilderState } from './builderReducer';

function run(state: BuilderState, ...actions: BuilderAction[]) {
  return actions.reduce(builderReducer, state);
}

function withBlocks(count: number) {
  let state = createInitialState();
  for (let i = 0; i < count; i++) {
    state = builderReducer(state, { type: 'add', block: createBlock('text', { x: 0, y: i * 3 }) });
  }
  return state;
}

describe('builderReducer', () => {
  it('adds a block and selects it', () => {
    const block = createBlock('text', { x: 2, y: 1 });
    const state = run(createInitialState(), { type: 'add', block });
    expect(state.layout.order).toEqual([block.id]);
    expect(state.selectedId).toBe(block.id);
  });

  it('moving one block keeps every other block object identical', () => {
    // This is what lets the other <Block> components skip re-rendering.
    const state = withBlocks(50);
    const [first, ...rest] = state.layout.order;
    const next = run(state, { type: 'setFrame', id: first!, frame: { x: 3, y: 0, w: 6, h: 3 } });

    expect(next.layout.blocks[first!]).not.toBe(state.layout.blocks[first!]);
    for (const id of rest) expect(next.layout.blocks[id]).toBe(state.layout.blocks[id]);
    expect(next.layout.order).toBe(state.layout.order);
  });

  it('moving a block keeps its props object, so content does not re-render', () => {
    const state = withBlocks(1);
    const id = state.layout.order[0]!;
    const next = run(state, { type: 'setFrame', id, frame: { x: 1, y: 1, w: 2, h: 2 } });
    expect(next.layout.blocks[id]!.props).toBe(state.layout.blocks[id]!.props);
  });

  it('clamps frames to the board', () => {
    const state = withBlocks(1);
    const id = state.layout.order[0]!;
    const next = run(state, { type: 'setFrame', id, frame: { x: 20, y: -4, w: 6, h: 3 } });
    expect(next.layout.blocks[id]).toMatchObject({ x: 6, y: 0 });
  });

  it('returns the same state when nothing changes', () => {
    const state = withBlocks(1);
    const id = state.layout.order[0]!;
    const b = state.layout.blocks[id]!;
    expect(run(state, { type: 'setFrame', id, frame: { x: b.x, y: b.y, w: b.w, h: b.h } })).toBe(state);
    expect(run(state, { type: 'remove', id: 'missing' })).toBe(state);
  });

  it('sanitizes property updates', () => {
    const state = withBlocks(1);
    const id = state.layout.order[0]!;
    const next = run(state, {
      type: 'updateProps',
      id,
      at: 0,
      patch: { color: 'red;background:url(x)', fontSize: 9999, text: 'hi\u0000' },
    });
    const block = next.layout.blocks[id]!;
    if (block.type !== 'text') throw new Error('expected text');
    expect(block.props.color).toBe('#1f2937');
    expect(block.props.fontSize).toBe(96);
    expect(block.props.text).toBe('hi');
  });

  it('removes a block and clears the selection', () => {
    const state = withBlocks(2);
    const id = state.selectedId!;
    const next = run(state, { type: 'remove', id });
    expect(next.layout.blocks[id]).toBeUndefined();
    expect(next.layout.order).not.toContain(id);
    expect(next.selectedId).toBeNull();
  });

  it('reorders', () => {
    const state = withBlocks(3);
    const [a, b, c] = state.layout.order;
    expect(run(state, { type: 'reorder', id: a!, toIndex: 2 }).layout.order).toEqual([b, c, a]);
    expect(run(state, { type: 'reorder', id: c!, toIndex: -5 }).layout.order).toEqual([c, a, b]);
  });

  it('undo and redo', () => {
    const state = withBlocks(2);
    const undone = run(state, { type: 'undo' });
    expect(undone.layout.order).toHaveLength(1);
    const redone = run(undone, { type: 'redo' });
    expect(redone.layout).toBe(state.layout);
    // a new change clears the redo stack
    const branched = run(undone, { type: 'clear' });
    expect(branched.future).toHaveLength(0);
  });

  it('groups rapid edits to the same field into one undo step', () => {
    const state = withBlocks(1);
    const id = state.layout.order[0]!;
    const typed = run(
      state,
      { type: 'updateProps', id, patch: { text: 'h' }, at: 1000 },
      { type: 'updateProps', id, patch: { text: 'he' }, at: 1100 },
      { type: 'updateProps', id, patch: { text: 'hey' }, at: 1200 },
    );
    expect(typed.past.length).toBe(state.past.length + 1);

    const later = run(typed, { type: 'updateProps', id, patch: { text: 'hey!' }, at: 1200 + COALESCE_MS + 1 });
    expect(later.past.length).toBe(typed.past.length + 1);

    expect(run(typed, { type: 'undo' }).layout).toBe(state.layout);
  });

  it('drops the selection on undo if the block no longer exists', () => {
    const state = withBlocks(1);
    expect(run(state, { type: 'undo' }).selectedId).toBeNull();
  });
});
