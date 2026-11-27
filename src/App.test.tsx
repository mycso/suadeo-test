import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { prepareImageUpload } from './utils/imageUpload';

// jsdom can't decode images, so the upload pipeline itself is unit tested in
// utils/imageUpload.test.ts; here it's mocked to test the UI wiring.
vi.mock('./utils/imageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./utils/imageUpload')>()),
  prepareImageUpload: vi.fn(),
}));
const mockUpload = vi.mocked(prepareImageUpload);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const imageFile = () => new File(['x'], 'photo.png', { type: 'image/png' });

function renderApp() {
  const user = userEvent.setup();
  const utils = render(<App />);
  const canvas = screen.getByLabelText('Canvas');
  return { user, canvas, ...utils };
}

beforeEach(() => {
  localStorage.clear();
});

describe('App', () => {
  it('shows the empty state', () => {
    renderApp();
    expect(screen.getByText('Your canvas is empty')).toBeInTheDocument();
    expect(screen.getByText(/Select a block on the canvas/)).toBeInTheDocument();
  });

  it('adds a block from the palette and edits it live', async () => {
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Text/ }));

    const block = within(canvas).getByRole('button', { name: 'Text block' });
    expect(block).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), { target: { value: 'Hello there' } });
    expect(within(canvas).getByText('Hello there')).toBeInTheDocument();
  });

  it('renders user text as text, not HTML', async () => {
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Text/ }));

    const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
    fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), { target: { value: payload } });

    expect(within(canvas).getByText(payload)).toBeInTheDocument();
    expect(canvas.querySelector('img, script')).toBeNull();
  });

  it('refuses a javascript: link on a button', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Button/ }));

    const input = screen.getByLabelText('Link');
    await user.type(input, 'javascript:alert(1)');
    await user.tab();

    expect(screen.getByRole('alert')).toHaveTextContent(/full http\(s\) URL/);
  });

  it('deletes the selected block with the keyboard', async () => {
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Image/ }));
    expect(within(canvas).getByRole('button', { name: 'Image block' })).toBeInTheDocument();

    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard('{Delete}');
    expect(within(canvas).queryByRole('button', { name: 'Image block' })).toBeNull();

    await user.keyboard('{Control>}z{/Control}');
    expect(within(canvas).getByRole('button', { name: 'Image block' })).toBeInTheDocument();
  });

  it('shows an error for a malformed import and keeps the current layout', async () => {
    const { user, container, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Text/ }));

    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['{"version":1,"blocks":'], 'broken.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/Import failed/)).toBeInTheDocument();
    expect(within(canvas).getByRole('button', { name: 'Text block' })).toBeInTheDocument();
  });

  it('imports a valid layout', async () => {
    const { container, canvas } = renderApp();
    const json = JSON.stringify({
      version: 1,
      blocks: [
        { id: 'a', type: 'text', x: 0, y: 0, w: 6, h: 2, props: { text: 'From file' } },
        { id: 'b', type: 'button', x: 0, y: 3, w: 3, h: 2, props: { label: 'Go' } },
      ],
    });
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(fileInput, { target: { files: [new File([json], 'layout.json')] } });

    expect(await screen.findByText(/Imported 2 blocks/)).toBeInTheDocument();
    expect(within(canvas).getByText('From file')).toBeInTheDocument();
    expect(within(canvas).getByText('Go')).toBeInTheDocument();
  });

  it('restores a saved layout and ignores a corrupted one', () => {
    localStorage.setItem('dnd-builder:layout', 'definitely not json');
    const { unmount } = render(<App />);
    expect(screen.getByText(/saved layout couldn't be loaded/)).toBeInTheDocument();
    unmount();

    localStorage.setItem(
      'dnd-builder:layout',
      JSON.stringify({ version: 1, blocks: [{ type: 'text', x: 0, y: 0, w: 4, h: 2, props: { text: 'Saved' } }] }),
    );
    render(<App />);
    expect(within(screen.getByLabelText('Canvas')).getByText('Saved')).toBeInTheDocument();
  });
  it('edits a selected text block in place on the canvas', async () => {
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Text/ }));
    const block = within(canvas).getByRole('button', { name: 'Text block' });

    // Already selected after adding, so a click opens the inline editor.
    await user.click(block);
    const editor = within(canvas).getByRole('textbox', { name: 'Edit text' });
    expect(editor).toHaveFocus();

    await user.clear(editor);
    await user.type(editor, 'Typed on canvas');
    expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('Typed on canvas');

    // Typing Backspace in the editor must not delete the block.
    await user.type(editor, '{Backspace}');
    expect(block).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(within(canvas).queryByRole('textbox', { name: 'Edit text' })).toBeNull();
    expect(within(canvas).getByText('Typed on canva')).toBeInTheDocument();
    expect(block).toHaveFocus();
  });

  it('does not open the inline editor on the click that selects a block', async () => {
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Text/ }));
    await user.keyboard('{Escape}');
    await user.click(within(canvas).getByRole('button', { name: 'Text block' }));
    expect(within(canvas).queryByRole('textbox', { name: 'Edit text' })).toBeNull();
  });

  it('uploads an image from the properties panel and can remove it', async () => {
    mockUpload.mockResolvedValue({ ok: true, src: PNG, bytes: 70 });
    const { user, canvas } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Image/ }));

    fireEvent.change(screen.getByTestId('image-upload-input'), { target: { files: [imageFile()] } });

    expect(await screen.findByText('Uploaded image')).toBeInTheDocument();
    expect(canvas.querySelector('img')).toHaveAttribute('src', PNG);
    // The URL box stays empty rather than showing the whole data URL.
    expect(screen.getByLabelText('Image URL')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Remove image' }));
    expect(canvas.querySelector('img')).toBeNull();
    expect(within(canvas).getByText('No image yet')).toBeInTheDocument();
  });

  it('shows why an upload was refused', async () => {
    mockUpload.mockResolvedValue({ ok: false, error: 'Use a PNG, JPEG, GIF or WebP image.' });
    renderApp();
    await userEvent.click(screen.getByRole('button', { name: /^Image/ }));
    fireEvent.change(screen.getByTestId('image-upload-input'), { target: { files: [imageFile()] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('PNG, JPEG, GIF or WebP');
  });

  it('adds an image block when an image file is dropped on the canvas', async () => {
    mockUpload.mockResolvedValue({ ok: true, src: PNG, bytes: 70 });
    const { canvas } = renderApp();
    fireEvent.drop(canvas, { dataTransfer: { files: [imageFile()], types: ['Files'] } });

    const block = await within(canvas).findByRole('button', { name: 'Image block' });
    expect(block).toHaveAttribute('aria-pressed', 'true');
    expect(block.querySelector('img')).toHaveAttribute('src', PNG);
  });
});
