# Block Builder

A small drag-and-drop page builder: add blocks from a palette, move and resize them on a 12-column grid, edit them in a properties panel, preview the responsive output, and save/load the layout as JSON.

React 18 · TypeScript · Vite · Tailwind CSS v4. No runtime dependencies besides React (Tailwind runs at build time only).

## Running it

Requires Node 18+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm test           # vitest (unit + component tests)
npm run typecheck
npm run build      # type-check and production build into dist/
npm run preview    # serve the production build
```

No environment variables or configuration are needed.

## Features

- **Palette**: text, image, button and container blocks. Drag one onto the canvas, or click it to add it below the existing blocks.
- **Canvas**: drag to move, drag the corner handle to resize. Positions snap to a 12-column × 24px grid, and a dashed outline shows where the block will land.
- **Layers**: stacking order, front-most first. Drag the handle to reorder, or use *Bring to front / Send to back* in the properties panel.
- **Images**: upload a PNG, JPEG, GIF or WebP from the properties panel (click, drag a file onto the drop zone, or paste), or use an https URL instead. You can also drop an image file straight onto the canvas: on an image block it replaces the picture, anywhere else it adds a new image block there. Uploads are resized and compressed in the browser and saved inside the layout, so they autosave, export and import with it.
- **Inline text editing**: click a text block that's already selected, double-click it, or press Enter on it to edit its text right on the canvas. Escape or Ctrl+Enter (or clicking elsewhere) finishes.
- **Properties panel**: text, font size, colours, alignment, URLs, radius, plus exact position and size. Changes show on the canvas as you type.
- **Undo / redo**: toolbar or Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y). Typing in one field is grouped into a single undo step.
- **Save / load**: autosaves to localStorage (debounced) and restores on reload. Export / Import as a `.json` file.
- **Preview**: renders the layout with CSS grid. Below 560px of width it switches to a single stacked column in reading order, which you can try with the desktop / tablet / mobile buttons.
- **Keyboard**: arrows move the selected block, Delete removes it, Ctrl+D duplicates, Escape deselects, Ctrl+S saves, Enter edits a selected text block. The common shortcuts are listed under the canvas.

## Structure

```
src/
  components/      presentational components
    Canvas.tsx         board, empty state, column-width measurement
    Block.tsx          one block on the canvas: move / resize / select
    BlockContent.tsx   renders a block's content (shared by canvas and preview)
    Palette.tsx        block palette with drag-to-add
    LayersPanel.tsx    virtualised, reorderable layer list
    PropertiesPanel.tsx
    Toolbar.tsx
    Preview.tsx        responsive output
    fields.tsx         form inputs used by the properties panel
    VirtualList.tsx
    Notices.tsx        toast messages
    ImageSourceField.tsx  image upload / URL picker for image blocks
    Icon.tsx           small inline SVG icon set (no icon library)
    ui.ts              shared Tailwind class recipes: buttons, panels, inputs
  hooks/
    useBuilder.ts          store access: useBuilderSelector, useBuilderActions
    usePointerDrag.ts      pointer-events drag helper (mouse / touch / pen)
    usePersistence.ts      autosave
    useLayoutFile.ts       import / export
    useKeyboardShortcuts.ts
  state/
    builderReducer.ts  all layout changes and undo/redo, pure and unit tested
    store.ts           tiny external store around the reducer
    selectors.ts
    BuilderProvider.tsx / NoticeProvider.tsx
  services/storage.ts  localStorage and file I/O
  styles.css           Tailwind import, design tokens, canvas / block / preview CSS
  types/block.ts
  utils/
    sanitize.ts        text / URL / image data URL / colour / number sanitizers
    imageUpload.ts     checks, resizes and compresses uploaded images
    validate.ts        validation of untrusted layout JSON
    serialize.ts       layout to and from JSON
    blockDefinitions.ts  defaults and per-type prop schema
    helpers.ts         grid maths
```

Components don't change state themselves. They call actions from `useBuilderActions()`, and every change goes through `builderReducer`. The layout in the store is the only source of truth: the canvas, layers, preview and export all read from it.

## Design decisions

### State model

The layout is normalised as `{ blocks: Record<id, Block>, order: id[] }`. `order` is also the z-order. Updating a block replaces only that block's object and the `blocks` map; every other block keeps its reference. Moving a block keeps its `props` object, so its content doesn't re-render either.

I used a small external store with `useSyncExternalStore` instead of Context + `useReducer`. With Context, every consumer re-renders whenever the value changes. Here each `<Block>` subscribes only to `state.layout.blocks[id]` and `state.selectedId === id`, so a change to one block re-renders that block and nothing else. The Canvas itself only re-renders when `order` changes, i.e. when blocks are added, removed or reordered. Zustand would have done the same job, but the store is about 30 lines, so I didn't think the dependency was worth it.

### Uploaded images

Uploads are stored in the layout itself as a base64 `data:` URL in the image block's `src`, not on a server, so the app still needs no backend and a layout stays a single JSON file. The trade-off is size: browsers give localStorage about 5 MB per site, so `imageUpload.ts` keeps each image small:

- Only PNG, JPEG, GIF and WebP are accepted, up to 20 MB, and the file must actually decode as an image.
- An image that's already within 1600px and the size cap is kept byte for byte, so animated GIFs stay animated.
- Anything bigger is scaled to at most 1600px on the long side and re-encoded as WebP (JPEG where the browser can't encode WebP), stepping down quality and then size until it's under about 512 KB. A 13.7 MB, 3000×2000 PNG comes out at about 430 KB in roughly 2 seconds.
- If storage still fills up, the toolbar's save status shows the existing "Could not save" error. Export still works.

The import limit was raised from 2 MB to 8 MB to make room for layouts with several images.

### Styling: Tailwind CSS v4

Tailwind is wired in through `@tailwindcss/vite` (see `vite.config.ts`); there's no `tailwind.config.js`. The design tokens live in the `@theme` block at the top of `src/styles.css` and become utilities: `bg-accent`, `text-ink`, `text-ink-muted`, `border-line`, `bg-app` and so on. To change the accent colour or the greys, edit them there.

- **App chrome** (toolbar, panels, fields, notices) is styled with utility classes in the components. Repeated recipes such as buttons, panels, inputs and segmented controls are plain strings in `components/ui.ts`, combined with a tiny `cx()` helper.
- **The canvas and block content stay in hand-written CSS** in `styles.css`, inside `@layer components` so utilities still win when both apply. That covers the grid-guide gradients, `contain:` on blocks, the selection tag and resize handle, the content shared by canvas and preview, and the preview's container query. These are performance or layout rules that utilities can't express cleanly.
- **User-chosen values** (colours, font size, alignment, radius) stay as inline `style`, because Tailwind can't generate classes for values picked at runtime. They're still sanitized first (see Security).
- Tailwind produces a normal static stylesheet, so the CSP is unchanged.

### Drag and drop: custom, not a library

I looked at dnd-kit and react-dnd. Both are built mostly around sortable lists and drop zones. This needed free positioning on a grid with snapping, resize and very tight control over re-renders, so I wrote a small `usePointerDrag` hook on Pointer Events:

- **Pointer capture** keeps events coming when the pointer leaves the block or the window, so fast drags don't get "lost".
- **requestAnimationFrame batching**: at most one update per frame, however many pointermove events arrive.
- **No store updates during a drag.** The dragged element follows the pointer through a `transform` written directly to the DOM (no React render). The block's own local state holds the snapped target cell and changes only when the pointer crosses into a new cell. The store gets a single `setFrame` on drop, which also gives one undo entry per drag.
- **Escape** or `pointercancel` cancels a drag and snaps back. A second pointer is ignored while a drag is running.
- **Works with touch** (`touch-action: none` on draggable elements).

### Performance

- `React.memo` on `Block`, `BlockContent` (custom compare on `props`), `LayerRow`, `PaletteItem`, `Toolbar`, `FrameEditor`.
- Selectors return existing references or primitives, so `useSyncExternalStore` bails out.
- Handlers passed to memoised children are `useCallback`, or read state through refs (see `LayersPanel`) so they stay stable.
- The canvas measures its column width with a `ResizeObserver` into a ref, not state. Resizing the window doesn't re-render any blocks, because they only read the width while dragging.
- `contain: layout paint style` on each block, so browser layout work stays local to the block that changed.
- The layers list is virtualised (fixed row height, about 40 lines in `VirtualList.tsx`). The palette has four items, so it doesn't need to be.
- Grid guides are CSS gradients, not DOM nodes.
- Autosave is debounced and driven by a store subscription, so it doesn't trigger renders.

**Profiling.** In dev mode the toolbar has a *Stress test* button that loads 1000 blocks. To check the re-render behaviour, open React DevTools → Profiler, turn on "Highlight updates when components render", and drag a block: only the dragged block should flash, and only when it crosses a grid cell. `src/state/builderReducer.test.ts` also asserts that moving one block of 50 leaves the other 49 block objects (and `order`) referentially identical.

### Security

- **No HTML injection.** User text is only ever rendered as React text children. There is no `dangerouslySetInnerHTML` anywhere. Control characters and Unicode bidi overrides are stripped, and lengths are capped.
- **Uploaded images** are only accepted as `data:image/(png|jpeg|gif|webp);base64,...` with valid base64 and no extra parameters, capped in length (`sanitizeImageDataUrl`). SVG is refused, both on upload and in imported files, because it can carry script. The CSP already allows `data:` images (`img-src`).
- **URLs** (image `src`, button `href`) go through `sanitizeUrl`. It parses with `new URL()`, allows only `https:`/`http:` (plus `mailto:` for links), and rejects relative URLs and URLs with credentials. That blocks `javascript:`, `data:`, `vbscript:`, `file:` and obfuscated variants. The panel keeps a draft and only commits a URL once it passes. Links render with `rel="noopener noreferrer nofollow"`, images with `referrerPolicy="no-referrer"`. In the editor, links aren't clickable at all.
- **Style values** are never free text. Colours must match a hex regex (or `transparent`), numbers are clamped integers, and alignment/fit are enums. So a field can't be used to inject things like `url(...)`, `;position:fixed` or `expression()`.
- **One choke point.** Every prop change, from the panel, an import or localStorage, is rebuilt through the same per-type `sanitize` in `blockDefinitions.ts`. The reducer can't store an unsanitized value.
- **Import validation** (`validate.ts`): size limit (2 MB), max block count, `version` check, then each block is rebuilt from scratch by copying only known fields. Unknown keys, including `__proto__`/`constructor`, are dropped, so prototype pollution isn't possible. Invalid blocks are skipped and reported. Ids are checked against a pattern and de-duplicated, and positions are clamped to the board. If nothing valid is left, the import is rejected and the current layout is kept.
- **localStorage is treated as untrusted** too and goes through the same validation. A corrupted save is ignored with a message instead of crashing the app.
- **Safe export.** Blocks are written field by field (no spreading), so runtime-only data can't leak into the file. The file contains only `version`, `grid` and `blocks`.
- **No secrets.** No API keys or tokens exist, nothing is logged, and `.env*` files are git-ignored.
- **CSP.** The production build adds a Content-Security-Policy meta tag (`script-src 'self'`, `object-src 'none'`, etc., see `vite.config.ts`). It's left out in dev because Vite's HMR needs inline scripts. In a real deployment it should be sent as an HTTP header.

### Edge cases handled

Empty canvas and empty preview states · deleting the selected block clears the selection (including via undo) · malformed / partial / hostile JSON imports · blocks dragged past the edges are clamped (both visually and in state) · dropping a palette item outside the canvas cancels it · rapid or overlapping drags (one active drag at a time, rAF-throttled) · reload restores the autosaved layout · storage full or disabled shows an error state · broken image URLs show a placeholder.

## Tests

```bash
npm test
```

- `utils/sanitize.test.ts`: URL, image data URL, colour, text and number sanitizers, including common XSS payloads.
- `utils/imageUpload.test.ts`: upload type and size checks, undecodable files, small files kept as-is. (Resizing needs a real browser canvas, so it was checked manually in Edge.)
- `utils/serialize.test.ts`: round trip, export whitelist, malformed / hostile imports, prototype pollution, clamping, duplicate ids.
- `state/builderReducer.test.ts`: all actions, structural sharing, undo/redo and edit grouping.
- `App.test.tsx`: adding and editing blocks, inline text editing on the canvas, image upload / removal / errors and dropping a file on the canvas, XSS rendering, URL rejection, keyboard delete and undo, import errors, restoring a saved layout.

## AI use

I used Claude (Anthropic's AI assistant, through Claude Code) for part of this project. Here's what it did and how the work was checked.

**Written with Claude**

- **Inline text editing**: the editing state in `Block.tsx` and the `InlineTextEditor` in `BlockContent.tsx`.
- **Tailwind CSS v4 migration and UI restyle**: the Vite plugin setup, the rewrite of `styles.css`, the shared class recipes in `components/ui.ts`, the icon set in `components/Icon.tsx`, and the markup and styling changes across the components.
- **Image uploads**: `utils/imageUpload.ts`, `components/ImageSourceField.tsx`, the image data-URL sanitizers in `utils/sanitize.ts`, file drop on the canvas, and the higher import limit.
- **Tests and docs for those changes**: their tests and the related sections of this README.

**Already in place before these changes**

The core of the app: the store and reducer (including undo/redo), the `usePointerDrag` drag system, the virtualised layers panel, the original sanitizers and import validation, serialisation, the preview, and the original test suite.

**How the AI-written code was checked**

- I reviewed the changes and kept them inside the existing architecture. Every prop change still goes through the reducer and the per-type sanitizers.
- The typecheck, the production build and the full test suite (82 tests) pass.
- New behaviour has tests, including security cases: SVG and non-base64 data URLs are rejected, and SVG is stripped from imported files.
- I checked the parts jsdom can't test in a real browser (Edge): the restyled UI at desktop and phone widths, inline editing, compressing a 13.7 MB PNG to about 430 KB, dropping files on the canvas, and uploads surviving a reload.

## Known limitations / next steps

- Containers are visual only: blocks aren't nested inside them, so in the stacked mobile view a container becomes its own panel instead of wrapping its contents.
- Uploaded images live in localStorage, so a layout with many large photos can hit the browser's ~5 MB limit. A real deployment would upload to object storage and keep only the URL in the layout.
- No multi-select or alignment guides beyond the grid snap.
- Layer reordering is pointer-only. Keyboard users can use Bring to front / Send to back.
