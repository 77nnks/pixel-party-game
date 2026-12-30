import type { Place } from '../life-catalog/script.ts';
import type { Random } from '../shared/types.ts';

/** 町の場所の並び。横に5つ、縦に3つ。仕様035。 */
const TOWN: readonly (readonly Place[])[] = [
  ['mountain', 'university', 'station', 'library', 'hospital'],
  ['stadium', 'classroom', 'park', 'shopping-street', 'office'],
  ['workshop', 'living-room', 'shop', 'hall', 'one-room'],
];
/** 隣の場所までの、横と縦のマスの数。場所のマスも数える。 */
const ACROSS = 3;
const DOWN = 2;
const COLUMNS = ((TOWN[0]?.length ?? 0) - 1) * ACROSS + 1;
const ROWS = (TOWN.length - 1) * DOWN + 1;

export interface Position {
  readonly x: number;
  readonly y: number;
}

/** マスのある所。左上から右下へ、順に番号が付く。横の道と、場所をつなぐ縦の道だけにある。 */
export const POSITIONS: readonly Position[] = Array.from(
  { length: COLUMNS * ROWS },
  (_, i) => ({ x: i % COLUMNS, y: Math.floor(i / COLUMNS) }),
).filter(({ x, y }) => y % DOWN === 0 || x % ACROSS === 0);
export const SQUARES = POSITIONS.length;
/** 地図の、横と縦のマスの数。 */
export const TOWN_SIZE = { columns: COLUMNS, rows: ROWS } as const;

const squareAt = (x: number, y: number): number =>
  POSITIONS.findIndex((each) => each.x === x && each.y === y);

/** そのマスのある場所。道のマスは、いちばん近い場所のものとする。 */
const PLACE_OF: readonly Place[] = POSITIONS.map(
  ({ x, y }) =>
    TOWN[Math.ceil(y / DOWN)]?.[Math.round(x / ACROSS)] ?? 'living-room',
);
export const placeOfSquare = (square: number): Place =>
  PLACE_OF[square] ?? 'living-room';

/** 場所の入り口。道の交差点にある。 */
export const ENTRANCES: ReadonlyMap<Place, number> = new Map(
  TOWN.flatMap((row, y) =>
    row.map((place, x) => [place, squareAt(x * ACROSS, y * DOWN)] as const),
  ),
);
export const entranceOf = (place: Place): number => ENTRANCES.get(place) ?? -1;

/** 始めは、全員がわが家にいる。 */
export const HOME = entranceOf('living-room');

const NEIGHBORS: readonly (readonly number[])[] = POSITIONS.map(({ x, y }) =>
  [
    squareAt(x, y - 1),
    squareAt(x - 1, y),
    squareAt(x + 1, y),
    squareAt(x, y + 1),
  ].filter((each) => each >= 0),
);
export const neighborsOf = (square: number): readonly number[] =>
  NEIGHBORS[square] ?? [];

const measured = new Map<number, readonly number[]>();
/** 町のどこからでも、そのマスまで何マスあるか。 */
export function distancesTo(square: number): readonly number[] {
  const known = measured.get(square);
  if (known) return known;
  const distances = Array.from({ length: SQUARES }, () => Infinity);
  distances[square] = 0;
  const queue = [square];
  for (const at of queue) {
    for (const next of neighborsOf(at)) {
      if (distances[next] !== Infinity) continue;
      distances[next] = (distances[at] ?? 0) + 1;
      queue.push(next);
    }
  }
  measured.set(square, distances);
  return distances;
}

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

/** たどってきた道の、最後の1マス。 */
interface Walked {
  readonly at: number;
  readonly came?: Walked;
}

const pathOf = (walk: Walked, steps: number): number[] => {
  const path: number[] = [];
  let each: Walked | undefined = walk;
  for (let i = 0; i < steps && each; i += 1) {
    path.unshift(each.at);
    each = each.came;
  }
  return path;
};

/** 出た目で止まれるマス。いくつも道があれば、短いものを使う。 */
export function landingsOf(
  stops: readonly StopSquare[],
  from: number,
  roll: number,
  /** 前にいたマス。すぐには引き返せない。 */
  before?: number,
): Landing[] {
  const found = new Map<number, Landing>();
  const stopAt = new Map(stops.map((each) => [each.square, each]));
  if (stopAt.get(from)?.stayable) found.set(from, { square: from, path: [] });
  // 呼ばれているマスがあれば、全部に着くまで先を調べる。
  const calling = new Set(
    stops.filter(({ calls }) => calls).map(({ square }) => square),
  );

  let walks: Walked[] = [
    { at: from, ...(before !== undefined && { came: { at: before } }) },
  ];
  for (let steps = 1; steps <= roll || calling.size > 0; steps += 1) {
    if (steps > SQUARES + roll) break;
    const ends = new Map<number, Walked>();
    for (const walk of walks) {
      for (const at of nextSquares(walk.at, walk.came?.at)) {
        // 同じ向きに同じマスへ着く道は、1つだけ残す。
        const key = walk.at * SQUARES + at;
        if (!ends.has(key)) ends.set(key, { at, came: walk });
      }
    }
    walks = [...ends.values()];
    for (const walk of walks) {
      const stop = stopAt.get(walk.at);
      const isOnWay = steps < roll && stop?.passable;
      if (steps !== roll && !isOnWay && !stop?.calls) continue;
      calling.delete(walk.at);
      if (!found.has(walk.at)) {
        found.set(walk.at, { square: walk.at, path: pathOf(walk, steps) });
      }
    }
  }
  return [...found.values()].sort((a, b) => a.path.length - b.path.length);
}
