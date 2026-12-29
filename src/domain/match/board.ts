import type { Random } from '../shared/types.ts';

/** 町を1周する道の、マスの数。場所ごとに2つずつ、右回りに並ぶ。仕様031。 */
export const RING = [
  'living-room',
  'classroom',
  'shopping-street',
  'office',
  'one-room',
  'shop',
] as const;
export const SQUARES = RING.length * 2;
/** 始めは、全員がわが家にいる。 */
export const HOME = 0;

const DIE = 6;

export const rollDie = (random: Random): number =>
  1 + Math.floor(random() * DIE);

/** 右回り、左回り、今いるマスに残る。 */
export type Direction = 'right' | 'left' | 'stay';

export interface Landing {
  readonly square: number;
  readonly direction: Direction;
}

/** 出来事のあるマス。 */
export interface OpenSquare {
  readonly square: number;
  readonly follows: boolean;
  /** 目が足りなくても止まれる。 */
  readonly calls?: boolean;
}

/** 出た目で止まれるマス。続きのマスは、通り過ぎるときにも止まれ、今いるなら残れる。 */
export function landingsOf(
  open: readonly OpenSquare[],
  from: number,
  roll: number,
): Landing[] {
  if (open.length === 0) return [];
  const walk = (direction: 'right' | 'left') => {
    const step = direction === 'right' ? 1 : -1;
    // 今いるマスは、1周した最後に来る。
    const distance = ({ square }: OpenSquare) =>
      (step * (square - from) + 2 * SQUARES - 1) % SQUARES;
    const ahead = [...open].sort((a, b) => distance(a) - distance(b));
    const goal = (roll - 1) % ahead.length;
    return ahead.flatMap(({ square, follows, calls }, i) =>
      i === goal || calls || (follows && i < roll)
        ? [{ square, direction, steps: i + 1 }]
        : [],
    );
  };
  const here = open.filter(({ square, follows }) => follows && square === from);
  const all = [
    ...here.map(({ square }) => ({
      square,
      direction: 'stay' as const,
      steps: 0,
    })),
    ...walk('right'),
    ...walk('left'),
  ].sort((a, b) => a.steps - b.steps);
  // 両側から行けるマスは、近いほうから行く。
  return all
    .filter(
      ({ square }, i) => all.findIndex((each) => each.square === square) === i,
    )
    .map(({ square, direction }) => ({ square, direction }));
}
