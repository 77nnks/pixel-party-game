import type { Keepsake, LifePillar } from '../../domain/life-catalog/types.ts';

/** 居間に置く、1人分の品。色はきょうだいの色。 */
export interface Shelf {
  readonly color: string;
  readonly pictures: readonly Keepsake['picture'][];
}

const ITEM = 6;
/** 居間の絵の中で、棚を付ける所。並び順は、きょうだいの順。 */
export const SHELVES = [
  { left: 26, top: 22, gap: 6 },
  { left: 25, top: 39, gap: 6 },
  { left: 130, top: 37, gap: 6 },
  { left: 138, top: 52, gap: 5 },
] as const;
export const SHELF_WIDTH = 32;

const INK: Readonly<Record<string, string>> = {
  o: '#46304a',
  w: '#fff0d8',
  r: '#d8482c',
  p: '#f7b6c4',
  y: '#ffd98a',
  k: '#c98a50',
  g: '#6f9a4a',
  b: '#4f9a94',
};

/** 横6、縦7の絵。 */
const PICTURES: Readonly<Record<Keepsake['picture'], readonly string[]>> = {
  drawing: [
    '......',
    'oooooo',
    'owwywo',
    'owrwwo',
    'orrwgo',
    'orggwo',
    'oooooo',
  ],
  box: ['......', '.oooo.', 'okyyko', 'oooooo', 'okyyko', 'okkkko', 'oooooo'],
  book: ['......', 'ooooo.', 'obbbwo', 'obybwo', 'obbbwo', 'obbbwo', 'ooooo.'],
  trophy: [
    'oooooo',
    'oyyyyo',
    'oyywyo',
    '.oyyo.',
    '..oo..',
    '.oyyo.',
    '.oooo.',
  ],
  guitar: [
    '....oo',
    '...oy.',
    '..ok..',
    '.okko.',
    'okkoko',
    'okkkko',
    '.oooo.',
  ],
  telescope: [
    '....oo',
    '..oobo',
    'oobbo.',
    '.obo..',
    '.oko..',
    'ok.ko.',
    'o...o.',
  ],
  plant: ['..gg..', '.gygg.', 'ggggyg', '.gogg.', '.oooo.', '.okko.', '..oo..'],
  dog: ['o...o.', 'okkko.', 'owkwo.', 'okoko.', '.kkkoo', '.okkko', '.oooo.'],
  photo: ['......', 'oooooo', 'owwwwo', 'owoowo', 'owppwo', 'obbbbo', 'oooooo'],
  mug: ['.w.w..', '..w.w.', 'oooo..', 'owwooo', 'orroro', 'owwoo.', 'oooo..'],
  tool: ['.oo.oo', '.ob.bo', '.obbbo', '..obo.', '..oko.', '..oko.', '..ooo.'],
  ball: ['......', '.oooo.', 'owrrwo', 'orwwro', 'orwwro', 'owrrwo', '.oooo.'],
  shell: ['......', '..oo..', '.oppo.', 'opwpwo', 'owpwpo', '.opwo.', '..oo..'],
  letter: [
    '......',
    '......',
    'oooooo',
    'oowwoo',
    'owoowo',
    'owwrwo',
    'oooooo',
  ],
  cake: ['..r...', '.oro..', '.oooo.', 'owwwwo', 'oppppo', 'owwwwo', 'oooooo'],
  radio: ['....o.', '...o..', 'oooooo', 'okokyo', 'ookoko', 'okokko', 'oooooo'],
  hat: ['......', '..oo..', '.orro.', '.orro.', '.oyyo.', 'oooooo', '......'],
  bag: ['..oo..', '.o..o.', 'oooooo', 'okkkko', 'okyyko', 'okkkko', 'oooooo'],
};

const stamp = (
  context: CanvasRenderingContext2D,
  rows: readonly string[],
  left: number,
  top: number,
) =>
  rows.forEach((row, y) =>
    [...row].forEach((code, x) => {
      const color = INK[code];
      if (!color) return;
      context.fillStyle = color;
      context.fillRect(left + x, top + y, 1, 1);
    }),
  );

/** 品が1つでもある人の棚を、居間の壁に描く。 */
export function drawShelves(
  context: CanvasRenderingContext2D,
  shelves: readonly Shelf[],
): void {
  shelves.forEach(({ color, pictures }, i) => {
    const place = SHELVES[i];
    if (!place || pictures.length === 0) return;
    const { left, top, gap } = place;
    context.fillStyle = '#46304a';
    context.fillRect(left - 1, top, SHELF_WIDTH + 1, 3);
    context.fillStyle = color;
    context.fillRect(left, top + 1, SHELF_WIDTH - 1, 1);
    pictures.forEach((picture, at) =>
      stamp(context, PICTURES[picture], left + at * gap, top - 7),
    );
  });
}

const icon = (rows: readonly string[]): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = ITEM;
  canvas.height = 7;
  canvas.className = 'pixels icon';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (context) stamp(context, rows, 0, 0);
  return canvas;
};

/** 1つの品だけを描いた、小さな絵。 */
export const keepsakeIcon = (picture: Keepsake['picture']) =>
  icon(PICTURES[picture]);

const PILLAR_ROWS: Readonly<Record<LifePillar, readonly string[]>> = {
  work: PICTURES.bag,
  money: ['.oooo.', 'oyyyyo', 'oykkyo', 'oykkyo', 'oykkyo', 'oyyyyo', '.oooo.'],
  love: ['......', 'oo..oo', 'orooro', 'orrrro', 'orrrro', '.orro.', '..oo..'],
  siblings: PICTURES.photo,
  freeTime: PICTURES.ball,
};
/** 暮らしの柱を表す、小さな絵。 */
export const pillarIcon = (pillar: LifePillar) => icon(PILLAR_ROWS[pillar]);
