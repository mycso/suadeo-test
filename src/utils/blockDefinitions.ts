import {
  ALIGNMENTS,
  IMAGE_FITS,
  type Block,
  type BlockType,
  type Frame,
  type PropsOf,
} from '../types/block';
import {
  LINK_PROTOCOLS,
  sanitizeBoolean,
  sanitizeColor,
  sanitizeEnum,
  sanitizeImageSrc,
  sanitizeNumber,
  sanitizeText,
  sanitizeUrl,
} from './sanitize';
import { clampFrame, createId } from './helpers';

export const TEXT_MAX = 2000;
export const LABEL_MAX = 80;

interface BlockDefinition<T extends BlockType> {
  type: T;
  label: string;
  description: string;
  size: Pick<Frame, 'w' | 'h'>;
  defaults: PropsOf<T>;
  /** Builds a complete, safe props object from untrusted input. */
  sanitize: (raw: Record<string, unknown>) => PropsOf<T>;
}

type Definitions = { [T in BlockType]: BlockDefinition<T> };

const textDefaults: PropsOf<'text'> = {
  text: 'Click to edit this text',
  fontSize: 16,
  color: '#1f2937',
  background: 'transparent',
  align: 'left',
  bold: false,
};

const imageDefaults: PropsOf<'image'> = { src: '', alt: '', fit: 'cover', radius: 4 };

const buttonDefaults: PropsOf<'button'> = {
  label: 'Button',
  href: '',
  color: '#ffffff',
  background: '#2563eb',
  align: 'center',
  radius: 6,
};

const containerDefaults: PropsOf<'container'> = {
  background: '#f3f4f6',
  borderColor: '#d1d5db',
  radius: 8,
};

export const BLOCK_DEFINITIONS: Definitions = {
  text: {
    type: 'text',
    label: 'Text',
    description: 'Paragraph or heading',
    size: { w: 6, h: 3 },
    defaults: textDefaults,
    sanitize: (raw) => ({
      text: sanitizeText(raw.text, TEXT_MAX),
      fontSize: sanitizeNumber(raw.fontSize, 8, 96, textDefaults.fontSize),
      color: sanitizeColor(raw.color, textDefaults.color),
      background: sanitizeColor(raw.background, textDefaults.background),
      align: sanitizeEnum(raw.align, ALIGNMENTS, textDefaults.align),
      bold: sanitizeBoolean(raw.bold, textDefaults.bold),
    }),
  },
  image: {
    type: 'image',
    label: 'Image',
    description: 'Upload a picture or use a URL',
    size: { w: 4, h: 8 },
    defaults: imageDefaults,
    sanitize: (raw) => ({
      src: sanitizeImageSrc(raw.src),
      alt: sanitizeText(raw.alt, 200),
      fit: sanitizeEnum(raw.fit, IMAGE_FITS, imageDefaults.fit),
      radius: sanitizeNumber(raw.radius, 0, 48, imageDefaults.radius),
    }),
  },
  button: {
    type: 'button',
    label: 'Button',
    description: 'Link styled as a button',
    size: { w: 3, h: 2 },
    defaults: buttonDefaults,
    sanitize: (raw) => ({
      label: sanitizeText(raw.label, LABEL_MAX),
      href: sanitizeUrl(raw.href, LINK_PROTOCOLS),
      color: sanitizeColor(raw.color, buttonDefaults.color),
      background: sanitizeColor(raw.background, buttonDefaults.background),
      align: sanitizeEnum(raw.align, ALIGNMENTS, buttonDefaults.align),
      radius: sanitizeNumber(raw.radius, 0, 48, buttonDefaults.radius),
    }),
  },
  container: {
    type: 'container',
    label: 'Container',
    description: 'Background panel / section',
    size: { w: 12, h: 10 },
    defaults: containerDefaults,
    sanitize: (raw) => ({
      background: sanitizeColor(raw.background, containerDefaults.background),
      borderColor: sanitizeColor(raw.borderColor, containerDefaults.borderColor),
      radius: sanitizeNumber(raw.radius, 0, 48, containerDefaults.radius),
    }),
  },
};

export const PALETTE_ITEMS = Object.values(BLOCK_DEFINITIONS);

export function createBlock(type: BlockType, position: Pick<Frame, 'x' | 'y'>): Block {
  const def = BLOCK_DEFINITIONS[type];
  const frame = clampFrame({ ...position, ...def.size });
  // The cast is safe: type and props come from the same definition.
  return { id: createId(), type, ...frame, props: { ...def.defaults } } as Block;
}

/** Merges a patch into a block's props and re-sanitizes the whole thing. */
export function applyPropsPatch(block: Block, patch: Record<string, unknown>): Block {
  const def = BLOCK_DEFINITIONS[block.type] as BlockDefinition<BlockType>;
  const props = def.sanitize({ ...block.props, ...patch });
  return { ...block, props } as Block;
}
