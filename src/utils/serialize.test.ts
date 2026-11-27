import type { Layout } from '../types/block';
import { createBlock } from './blockDefinitions';
import { MAX_BLOCKS } from './helpers';
import { parseLayout, serializeLayout } from './serialize';

function makeLayout(): Layout {
  const a = createBlock('text', { x: 0, y: 0 });
  const b = createBlock('button', { x: 6, y: 4 });
  return { blocks: { [a.id]: a, [b.id]: b }, order: [a.id, b.id] };
}

describe('serialize / parse round trip', () => {
  it('reproduces the same layout', () => {
    const layout = makeLayout();
    const result = parseLayout(serializeLayout(layout));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.layout).toEqual(layout);
    expect(result.warnings).toEqual([]);
  });

  it('only exports known fields', () => {
    const layout = makeLayout();
    const id = layout.order[0]!;
    // simulate something extra being attached at runtime
    (layout.blocks[id] as unknown as Record<string, unknown>).secret = 'token';
    const json = JSON.parse(serializeLayout(layout));
    expect(Object.keys(json)).toEqual(['version', 'grid', 'blocks']);
    expect(json.blocks[0].secret).toBeUndefined();
  });
});

describe('parseLayout with bad input', () => {
  it.each([
    ['', 'empty'],
    ['{not json', 'not valid JSON'],
    ['[]', 'must be a JSON object'],
    ['null', 'must be a JSON object'],
    ['{"version":2,"blocks":[]}', 'Unsupported layout version'],
    ['{"version":1}', 'missing'],
  ])('rejects %j', (input, message) => {
    const result = parseLayout(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(message);
  });

  it('rejects when every block is invalid', () => {
    const result = parseLayout(JSON.stringify({ version: 1, blocks: [{ type: 'script' }, 42] }));
    expect(result.ok).toBe(false);
  });

  it('rejects too many blocks', () => {
    const blocks = Array.from({ length: MAX_BLOCKS + 1 }, () => ({ type: 'text', x: 0, y: 0, w: 1, h: 1 }));
    expect(parseLayout(JSON.stringify({ version: 1, blocks })).ok).toBe(false);
  });

  it('skips invalid blocks but keeps valid ones, with warnings', () => {
    const result = parseLayout(
      JSON.stringify({
        version: 1,
        blocks: [
          { type: 'text', x: 0, y: 0, w: 4, h: 2, props: { text: 'ok' } },
          { type: 'iframe', x: 0, y: 0, w: 4, h: 2 },
          { type: 'text', x: 'a', y: 0, w: 4, h: 2 },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.layout.order).toHaveLength(1);
    expect(result.warnings).toHaveLength(2);
  });

  it('sanitizes dangerous values instead of trusting them', () => {
    const result = parseLayout(
      JSON.stringify({
        version: 1,
        blocks: [
          {
            id: 'btn',
            type: 'button',
            x: 0,
            y: 0,
            w: 3,
            h: 2,
            props: {
              label: 'Click',
              href: 'javascript:alert(document.cookie)',
              background: 'red;position:fixed;inset:0',
              onclick: 'alert(1)',
            },
          },
          {
            id: 'img',
            type: 'image',
            x: 0,
            y: 3,
            w: 3,
            h: 3,
            props: { src: 'data:image/svg+xml,<svg onload=alert(1)>' },
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const btn = result.layout.blocks.btn;
    expect(btn?.type).toBe('button');
    if (btn?.type !== 'button') return;
    expect(btn.props.href).toBe('');
    expect(btn.props.background).toBe('#2563eb');
    expect(btn.props).not.toHaveProperty('onclick');

    const img = result.layout.blocks.img;
    if (img?.type !== 'image') throw new Error('expected image');
    expect(img.props.src).toBe('');
  });

  it('clamps blocks that are out of bounds', () => {
    const result = parseLayout(
      JSON.stringify({ version: 1, blocks: [{ type: 'text', x: 50, y: -10, w: 99, h: 0 }] }),
    );
    if (!result.ok) throw new Error(result.error);
    const block = Object.values(result.layout.blocks)[0]!;
    expect(block).toMatchObject({ x: 0, y: 0, w: 12, h: 1 });
  });

  it('replaces duplicate or malformed ids', () => {
    const result = parseLayout(
      JSON.stringify({
        version: 1,
        blocks: [
          { id: 'same', type: 'text', x: 0, y: 0, w: 1, h: 1 },
          { id: 'same', type: 'text', x: 0, y: 1, w: 1, h: 1 },
          { id: '<img src=x>', type: 'text', x: 0, y: 2, w: 1, h: 1 },
        ],
      }),
    );
    if (!result.ok) throw new Error(result.error);
    expect(new Set(result.layout.order).size).toBe(3);
    expect(result.layout.order[0]).toBe('same');
    expect(result.layout.order).not.toContain('<img src=x>');
  });

  it('does not let __proto__ in the file pollute objects', () => {
    const text =
      '{"version":1,"__proto__":{"polluted":true},"blocks":[{"type":"text","x":0,"y":0,"w":1,"h":1,"props":{"__proto__":{"polluted":true}}}]}';
    const result = parseLayout(text);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (!result.ok) return;
    const block = Object.values(result.layout.blocks)[0]!;
    expect((block.props as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('uploaded images in layouts', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  it('round-trips an uploaded image', () => {
    const img = createBlock('image', { x: 0, y: 0 });
    img.props = { ...img.props, src: png };
    const result = parseLayout(serializeLayout({ blocks: { [img.id]: img }, order: [img.id] }));
    expect(result.ok && result.layout.blocks[img.id]?.props).toMatchObject({ src: png });
  });

  it('drops an SVG data URL from an imported file', () => {
    const json = JSON.stringify({
      version: 1,
      blocks: [{ id: 'a', type: 'image', x: 0, y: 0, w: 4, h: 4, props: { src: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' } }],
    });
    const result = parseLayout(json);
    expect(result.ok && result.layout.blocks.a?.props).toMatchObject({ src: '' });
  });
});
