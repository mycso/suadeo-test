import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Block, ButtonBlock, ContainerBlock, ImageBlock, TextBlock } from '../types/block';
import { TEXT_MAX } from '../utils/blockDefinitions';

interface Props {
  block: Block;
  /** false in the editor: links don't navigate and nothing takes focus. */
  interactive: boolean;
}

// All user text is rendered as React text children, which React escapes.
// Nothing here uses dangerouslySetInnerHTML, and every value used in a style
// has already been through sanitize.ts (hex colours, clamped numbers, enums).

function textStyle(props: TextBlock['props']): CSSProperties {
  return {
    fontSize: props.fontSize,
    color: props.color,
    background: props.background,
    textAlign: props.align,
    fontWeight: props.bold ? 700 : 400,
  };
}

function TextContent({ props }: { props: TextBlock['props'] }) {
  const style = textStyle(props);
  return (
    <div className="content content-text" style={style}>
      {props.text || <span className="content-placeholder">Empty text</span>}
    </div>
  );
}

interface InlineTextEditorProps {
  props: TextBlock['props'];
  onChange: (text: string) => void;
  /** Escape or Ctrl/Cmd+Enter (keyboard: true), or blur (keyboard: false). */
  onDone: (keyboard: boolean) => void;
}

/**
 * Edits a text block's text in place on the canvas. Styled like the rendered
 * text so the block doesn't jump when editing starts.
 */
export function InlineTextEditor({ props, onChange, onDone }: InlineTextEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Keep keys away from the block's own handlers (Enter / Space select it).
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      onDone(true);
    }
  };

  return (
    <textarea
      ref={ref}
      className="content-text content-text-editor"
      style={textStyle(props)}
      value={props.text}
      maxLength={TEXT_MAX}
      aria-label="Edit text"
      placeholder="Empty text"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => onDone(false)}
      // Clicking inside the editor places the caret; it must not start a drag.
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

function ImageContent({ props }: { props: ImageBlock['props'] }) {
  const [failed, setFailed] = useState(false);

  if (!props.src) {
    return <div className="content content-image-empty">No image yet</div>;
  }
  if (failed) {
    return <div className="content content-image-empty">Image failed to load</div>;
  }
  return (
    <img
      className="content content-image"
      src={props.src}
      alt={props.alt}
      style={{ objectFit: props.fit, borderRadius: props.radius }}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

function ButtonContent({ props, interactive }: { props: ButtonBlock['props']; interactive: boolean }) {
  const style: CSSProperties = {
    color: props.color,
    background: props.background,
    borderRadius: props.radius,
  };
  const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
  const label = props.label || 'Button';

  return (
    <div className="content content-button-wrap" style={{ justifyContent: justify }}>
      {interactive && props.href ? (
        <a
          className="content-button"
          style={style}
          href={props.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          {label}
        </a>
      ) : (
        <span className="content-button" style={style}>
          {label}
        </span>
      )}
    </div>
  );
}

function ContainerContent({ props }: { props: ContainerBlock['props'] }) {
  return (
    <div
      className="content content-container"
      style={{
        background: props.background,
        borderColor: props.borderColor,
        borderRadius: props.radius,
      }}
    />
  );
}

function BlockContentInner({ block, interactive }: Props) {
  switch (block.type) {
    case 'text':
      return <TextContent props={block.props} />;
    case 'image':
      // key resets the error state when the URL changes
      return <ImageContent key={block.props.src} props={block.props} />;
    case 'button':
      return <ButtonContent props={block.props} interactive={interactive} />;
    case 'container':
      return <ContainerContent props={block.props} />;
  }
}

// Moving or resizing a block creates a new block object but keeps the same
// props object, so the content can skip rendering in that case.
export const BlockContent = memo(
  BlockContentInner,
  (prev, next) =>
    prev.block.props === next.block.props &&
    prev.block.type === next.block.type &&
    prev.interactive === next.interactive,
);
