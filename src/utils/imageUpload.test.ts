import { dataUrlBytes, MAX_UPLOAD_BYTES, prepareImageUpload } from './imageUpload';

// 1x1 transparent PNG
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const pngFile = () => new File([Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0))], 'dot.png', { type: 'image/png' });

// jsdom has no image decoding or object URLs: stub just enough of both.
function stubDecode(impl: () => Promise<void>) {
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: impl, configurable: true, writable: true });
}

describe('prepareImageUpload', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    delete (HTMLImageElement.prototype as { decode?: unknown }).decode;
  });

  it('rejects file types other than PNG / JPEG / GIF / WebP', async () => {
    for (const [name, type] of [['a.svg', 'image/svg+xml'], ['a.html', 'text/html'], ['a', '']] as const) {
      const result = await prepareImageUpload(new File(['x'], name, { type }));
      expect(result).toEqual({ ok: false, error: expect.stringMatching(/PNG, JPEG, GIF or WebP/) });
    }
  });

  it('rejects files over the upload limit before decoding them', async () => {
    const file = pngFile();
    Object.defineProperty(file, 'size', { value: MAX_UPLOAD_BYTES + 1 });
    const result = await prepareImageUpload(file);
    expect(result.ok).toBe(false);
  });

  it("rejects a file that doesn't decode as an image", async () => {
    stubDecode(() => Promise.reject(new Error('broken')));
    const result = await prepareImageUpload(new File(['not really a png'], 'fake.png', { type: 'image/png' }));
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/couldn't be read as an image/) });
  });

  it('keeps a small image byte for byte', async () => {
    stubDecode(() => Promise.resolve());
    const result = await prepareImageUpload(pngFile());
    expect(result).toEqual({ ok: true, src: `data:image/png;base64,${PNG_BASE64}`, bytes: dataUrlBytes(`data:image/png;base64,${PNG_BASE64}`) });
  });
});
