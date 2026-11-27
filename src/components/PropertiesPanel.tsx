import { memo, useCallback, type ReactNode } from 'react';
import {
  ALIGNMENTS,
  IMAGE_FITS,
  type Block,
  type ButtonBlock,
  type ContainerBlock,
  type Frame,
  type ImageBlock,
  type TextBlock,
} from '../types/block';
import { useBuilderActions, useBuilderSelector } from '../hooks/useBuilder';
import { selectSelectedBlock } from '../state/selectors';
import { BLOCK_DEFINITIONS, LABEL_MAX, TEXT_MAX } from '../utils/blockDefinitions';
import { GRID_COLUMNS, MAX_ROWS } from '../utils/helpers';
import { LINK_PROTOCOLS, sanitizeUrl } from '../utils/sanitize';
import {
  CheckboxField,
  ColorField,
  NumberField,
  SegmentedField,
  TextAreaField,
  TextField,
  UrlField,
} from './fields';
import { BlockIcon } from './BlockIcon';
import { ImageSourceField } from './ImageSourceField';
import { Icon, type IconName } from './Icon';
import { btn, cx, panel, panelTitle } from './ui';

type Patch = Record<string, unknown>;
type EditorProps<B extends Block> = { block: B; onChange: (patch: Patch) => void };

const sanitizeLinkUrl = (raw: string) => sanitizeUrl(raw, LINK_PROTOCOLS);

function TextEditor({ block, onChange }: EditorProps<TextBlock>) {
  const p = block.props;
  return (
    <>
      <TextAreaField label="Text" value={p.text} maxLength={TEXT_MAX} onChange={(text) => onChange({ text })} />
      <NumberField label="Font size" value={p.fontSize} min={8} max={96} onChange={(fontSize) => onChange({ fontSize })} />
      <SegmentedField label="Alignment" value={p.align} options={ALIGNMENTS} onChange={(align) => onChange({ align })} />
      <CheckboxField label="Bold" value={p.bold} onChange={(bold) => onChange({ bold })} />
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="Text colour" value={p.color} onChange={(color) => onChange({ color })} />
        <ColorField label="Background" value={p.background} allowTransparent onChange={(background) => onChange({ background })} />
      </div>
    </>
  );
}

function ImageEditor({ block, onChange }: EditorProps<ImageBlock>) {
  const p = block.props;
  return (
    <>
      <ImageSourceField value={p.src} onChange={(src) => onChange({ src })} />
      <TextField label="Alt text (describe the image)" value={p.alt} maxLength={200} onChange={(alt) => onChange({ alt })} />
      <SegmentedField label="Fit" value={p.fit} options={IMAGE_FITS} onChange={(fit) => onChange({ fit })} />
      <NumberField label="Corner radius" value={p.radius} min={0} max={48} onChange={(radius) => onChange({ radius })} />
    </>
  );
}

function ButtonEditor({ block, onChange }: EditorProps<ButtonBlock>) {
  const p = block.props;
  return (
    <>
      <TextField label="Label" value={p.label} maxLength={LABEL_MAX} onChange={(label) => onChange({ label })} />
      <UrlField
        label="Link"
        value={p.href}
        placeholder="https://... or mailto:..."
        sanitize={sanitizeLinkUrl}
        onChange={(href) => onChange({ href })}
      />
      <SegmentedField label="Alignment" value={p.align} options={ALIGNMENTS} onChange={(align) => onChange({ align })} />
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="Text colour" value={p.color} onChange={(color) => onChange({ color })} />
        <ColorField label="Background" value={p.background} onChange={(background) => onChange({ background })} />
      </div>
      <NumberField label="Corner radius" value={p.radius} min={0} max={48} onChange={(radius) => onChange({ radius })} />
    </>
  );
}

function ContainerEditor({ block, onChange }: EditorProps<ContainerBlock>) {
  const p = block.props;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="Background" value={p.background} allowTransparent onChange={(background) => onChange({ background })} />
        <ColorField label="Border" value={p.borderColor} allowTransparent onChange={(borderColor) => onChange({ borderColor })} />
      </div>
      <NumberField label="Corner radius" value={p.radius} min={0} max={48} onChange={(radius) => onChange({ radius })} />
    </>
  );
}

const FrameEditor = memo(function FrameEditor({
  x,
  y,
  w,
  h,
  onChange,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  onChange: (frame: Frame) => void;
}) {
  const frame = { x, y, w, h };
  return (
    <div className="grid grid-cols-2 gap-x-3">
      <NumberField label="Column" value={x} min={0} max={GRID_COLUMNS - 1} onChange={(v) => onChange({ ...frame, x: v })} />
      <NumberField label="Row" value={y} min={0} max={MAX_ROWS} onChange={(v) => onChange({ ...frame, y: v })} />
      <NumberField label="Width" value={w} min={1} max={GRID_COLUMNS} onChange={(v) => onChange({ ...frame, w: v })} />
      <NumberField label="Height" value={h} min={1} max={MAX_ROWS} onChange={(v) => onChange({ ...frame, h: v })} />
    </div>
  );
});

function BlockEditor({ block, onChange }: EditorProps<Block>) {
  switch (block.type) {
    case 'text':
      return <TextEditor block={block} onChange={onChange} />;
    case 'image':
      return <ImageEditor block={block} onChange={onChange} />;
    case 'button':
      return <ButtonEditor block={block} onChange={onChange} />;
    case 'container':
      return <ContainerEditor block={block} onChange={onChange} />;
  }
}

const asideClass = cx(panel, 'md:sticky md:top-[72px] md:max-h-[calc(100vh-88px)] md:overflow-y-auto');

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="border-t border-line px-4 py-3.5 first:border-t-0">
      {title && <h3 className={cx(panelTitle, 'mb-3')}>{title}</h3>}
      {children}
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button type="button" className={cx(btn.base, btn.sm, danger ? btn.danger : btn.secondary, 'w-full')} onClick={onClick}>
      <Icon name={icon} size={14} />
      {label}
    </button>
  );
}

export function PropertiesPanel() {
  const block = useBuilderSelector(selectSelectedBlock);
  const actions = useBuilderActions();
  const id = block?.id;

  const handlePropsChange = useCallback((patch: Patch) => id && actions.updateProps(id, patch), [actions, id]);
  const handleFrameChange = useCallback((frame: Frame) => id && actions.setFrame(id, frame), [actions, id]);

  if (!block) {
    return (
      <aside className={asideClass} aria-labelledby="props-title">
        <div className="px-4 pt-3.5">
          <h2 id="props-title" className={panelTitle}>
            Properties
          </h2>
        </div>
        <div className="flex flex-col items-center gap-2 px-4 pt-6 pb-8 text-center">
          <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-ink-muted" aria-hidden>
            <Icon name="cursor" size={18} />
          </span>
          <p className="text-sm text-ink-muted">Select a block on the canvas to edit it.</p>
        </div>
      </aside>
    );
  }

  const { x, y, w, h } = block;

  return (
    <aside className={asideClass} aria-labelledby="props-title">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-t-xl border-b border-line bg-white/95 px-4 py-3 backdrop-blur">
        <h2 id="props-title" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="grid size-7 place-items-center rounded-md bg-accent-soft text-accent">
            <BlockIcon type={block.type} />
          </span>
          {BLOCK_DEFINITIONS[block.type].label}
        </h2>
        <button type="button" className={cx(btn.base, btn.sm, btn.ghost)} onClick={() => actions.select(null)} title="Deselect (Esc)">
          Done
        </button>
      </div>

      {/* key: remount the fields when switching blocks so drafts don't carry over */}
      <Section key={block.id} title="Content & style">
        <BlockEditor block={block} onChange={handlePropsChange} />
      </Section>

      <Section title="Position & size">
        <FrameEditor x={x} y={y} w={w} h={h} onChange={handleFrameChange} />
      </Section>

      <Section title="Arrange">
        <div className="grid grid-cols-2 gap-2">
          <ActionButton icon="front" label="Bring to front" onClick={() => actions.bringToFront(block.id)} />
          <ActionButton icon="back" label="Send to back" onClick={() => actions.sendToBack(block.id)} />
          <ActionButton icon="copy" label="Duplicate" onClick={() => actions.duplicate(block.id)} />
          <ActionButton icon="trash" label="Delete" danger onClick={() => actions.remove(block.id)} />
        </div>
      </Section>
    </aside>
  );
}
