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

export const DIE = 6;

export const rollDie = (random: Random): number =>
  1 + Math.floor(random() * DIE);

/** 右回り、左回り、今いるマスに残る。 */
export type Direction = 'right' | 'left' | 'stay';

export interface Landing {
  readonly square: number;
  readonly direction: Direction;
}

/** 途中でも止まれるマス。 */
export interface StopSquare {
  readonly square: number;
  /** 通るときにも止まれる。 */
  readonly passable: boolean;
  /** 今いるなら、動かずに残れる。 */
  readonly stayable?: boolean;
  /** 目が足りなくても止まれる。 */
  readonly calls?: boolean;
}

/** 出た目で止まれるマス。両側から行けるマスは、近いほうから行く。 */
export function landingsOf(
  stops: readonly StopSquare[],
  from: number,
  roll: number,
): Landing[] {
  const stopAt = (square: number) =>
    stops.find((each) => each.square === square);
  const walk = (direction: 'right' | 'left') =>
    Array.from({ length: SQUARES }, (_, i) => i + 1).flatMap((steps) => {
      const step = direction === 'right' ? steps : -steps;
      const square = (from + step + SQUARES) % SQUARES;
      const stop = stopAt(square);
      return steps === roll ||
        (steps < SQUARES && (stop?.calls || (stop?.passable && steps < roll)))
        ? [{ square, direction, steps }]
        : [];
    });
  const all: (Landing & { steps: number })[] = [
    ...(stopAt(from)?.stayable
      ? [{ square: from, direction: 'stay' as const, steps: 0 }]
      : []),
    ...walk('right'),
    ...walk('left'),
  ].sort((a, b) => a.steps - b.steps);
  return all
    .filter(
      ({ square }, i) => all.findIndex((each) => each.square === square) === i,
    )
    .map(({ square, direction }) => ({ square, direction }));
}
