export const BLOCK_TYPES = ['text', 'image', 'button', 'container'] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const ALIGNMENTS = ['left', 'center', 'right'] as const;
export type Align = (typeof ALIGNMENTS)[number];

export const IMAGE_FITS = ['cover', 'contain'] as const;
export type ImageFit = (typeof IMAGE_FITS)[number];

/** Position and size in grid units (columns / rows), not pixels. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BaseBlock extends Frame {
  id: string;
}

export interface TextBlock extends BaseBlock {
  type: 'text';
  props: {
    text: string;
    fontSize: number;
    color: string;
    background: string;
    align: Align;
    bold: boolean;
  };
}

export interface ImageBlock extends BaseBlock {
  type: 'image';
  props: {
    src: string;
    alt: string;
    fit: ImageFit;
    radius: number;
  };
}

export interface ButtonBlock extends BaseBlock {
  type: 'button';
  props: {
    label: string;
    href: string;
    color: string;
    background: string;
    align: Align;
    radius: number;
  };
}

export interface ContainerBlock extends BaseBlock {
  type: 'container';
  props: {
    background: string;
    borderColor: string;
    radius: number;
  };
}

export type Block = TextBlock | ImageBlock | ButtonBlock | ContainerBlock;

export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;
export type PropsOf<T extends BlockType> = BlockOf<T>['props'];

/**
 * Layout as it lives in memory. Blocks are normalised by id so updating one
 * block only replaces that one object; `order` doubles as the z-order
 * (last = front).
 */
export interface Layout {
  blocks: Record<string, Block>;
  order: string[];
}

/** Shape written to / read from JSON. */
export interface SerializedLayout {
  version: 1;
  grid: { columns: number; rowHeight: number };
  blocks: Block[];
}
