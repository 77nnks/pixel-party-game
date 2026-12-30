import type { Place } from '../life-catalog/script.ts';
import type { Random } from '../shared/types.ts';

/** 町の場所。マスは場所ごとに4つずつ、この順に番号が付く。仕様033。 */
const PLACES = [
  'living-room',
  'classroom',
  'shopping-street',
  'office',
  'one-room',
  'shop',
] as const satisfies readonly Place[];
const EACH = 4;
export const SQUARES = PLACES.length * EACH;
/** 始めは、全員がわが家にいる。 */
export const HOME = 0;

/** マスのある場所。 */
export const placeOfSquare = (square: number): Place =>
  PLACES[Math.floor(square / EACH)] ?? 'living-room';

/** 町の道。並んだマスは、隣どうしでつながる。輪が3つできる。 */
export const ROADS: readonly (readonly number[])[] = [
  // 上の大通り。学校、商店街、会社の前を通る。
  [4, 5, 6, 7, 8, 9, 10, 12, 13, 14],
  // 下の通り。わが家、お店、アパートの前を通る。
  [2, 0, 1, 22, 21, 20, 19, 18, 17, 16],
  // 縦の道。
  [4, 3, 2],
  [7, 23, 22],
  [10, 11, 19],
  [14, 15, 16],
];

export const neighborsOf = (square: number): number[] =>
  ROADS.flatMap((road) => {
    const at = road.indexOf(square);
    return at < 0 ? [] : [road[at - 1], road[at + 1]];
  }).filter((each) => each !== undefined);

/** 次に進めるマス。来た道は、すぐには引き返せない。 */
export const nextSquares = (at: number, before?: number): number[] =>
  neighborsOf(at).filter((each) => each !== before);

export const DIE = 6;

export const rollDie = (random: Random): number =>
  1 + Math.floor(random() * DIE);

export interface Landing {
  readonly square: number;
  /** 通るマス。止まるマスで終わる。動かずに残るなら、空。 */
  readonly path: readonly number[];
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

/** 出た目で止まれるマス。いくつも道があれば、短いものを使う。 */
export function landingsOf(
  stops: readonly StopSquare[],
  from: number,
  roll: number,
  /** 前にいたマス。すぐには引き返せない。 */
  before?: number,
): Landing[] {
  const found = new Map<number, Landing>();
  const land = (square: number, path: readonly number[]) => {
    if (!found.has(square)) found.set(square, { square, path });
  };
  const stopAt = (square: number) =>
    stops.find((each) => each.square === square);
  if (stopAt(from)?.stayable) land(from, []);

  let walks: (readonly number[])[] = [[]];
  // 呼ばれているマスがあれば、着くまで先を調べる。どこへも、マスの数より多く進まずに着く。
  const isCalled = stops.some(({ calls }) => calls);
  const far = isCalled ? Math.max(roll, SQUARES) : roll;
  for (let steps = 1; steps <= far; steps += 1) {
    const ends = new Map<string, readonly number[]>();
    for (const path of walks) {
      const at = path.at(-1) ?? from;
      const last = path.length === 0 ? before : [from, ...path].at(-2);
      for (const next of nextSquares(at, last)) {
        // 同じ向きに同じマスへ着く道は、1つだけ残す。
        const key = `${at}-${next}`;
        if (!ends.has(key)) ends.set(key, [...path, next]);
      }
    }
    walks = [...ends.values()];
    for (const path of walks) {
      const square = path.at(-1) ?? from;
      const stop = stopAt(square);
      const isOnWay = steps < roll && stop?.passable;
      if (steps === roll || isOnWay || stop?.calls) land(square, path);
    }
  }
  return [...found.values()].sort((a, b) => a.path.length - b.path.length);
}
