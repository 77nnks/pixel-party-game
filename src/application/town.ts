import type {
  LifeCatalog,
  LifePillar,
  SquareKind,
} from '../domain/life-catalog/types.ts';
import type { Place } from '../domain/life-catalog/script.ts';
import {
  HOME,
  type Landing,
  nextSquares,
  placeOfSquare,
} from '../domain/match/board.ts';
import { swayOf } from '../domain/match/price.ts';
import { HAND } from '../domain/match/cards.ts';
import { reachableFrom } from '../domain/match/match.ts';
import type { Spot } from '../domain/match/spots.ts';
import { ADULT, findScene } from '../domain/match/scenes.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { SiblingId } from '../domain/shared/types.ts';

/** 町の地図での、場所の名前。仕様028。 */
export const PLACE_NAMES: Readonly<Record<Place, string>> = {
  classroom: '学校',
  'shopping-street': '商店街',
  office: '会社',
  'living-room': 'わが家',
  shop: 'お店',
  'one-room': 'アパート',
};

/** 地図のマスに書く、短い名前。仕様032。 */
export const SQUARE_LABELS: Readonly<Record<SquareKind, string>> = {
  event: '出来事',
  family: '家族',
  item: 'アイテム',
  pay: 'お金',
  study: 'まなび',
  rest: '休み',
  happening: '？',
};

/** 文章の中での、マスの名前。 */
export const squareName = (kind: SquareKind, age: number): string => {
  switch (kind) {
    case 'pay':
      return age < ADULT ? 'おこづかいマス' : 'お給料マス';
    case 'rest':
      return 'ひと休みマス';
    case 'happening':
      return 'ハプニングマス';
    default:
      return `${SQUARE_LABELS[kind]}マス`;
  }
};

/** 止まれるマスの札。 */
export interface Stop {
  readonly square: number;
  readonly kind: SquareKind;
  readonly place: Place;
  /** 起きそうなこと。 */
  readonly title: string;
  /** 伸びそうな柱。伸びる道が多いものから2つまで。 */
  readonly rises: readonly LifePillar[];
  readonly follows: boolean;
  readonly meets: readonly SiblingId[];
  /** 通るマス。 */
  readonly path: readonly number[];
}

/** 四択のないマスで起きること。 */
const effectOf = (
  kind: SquareKind,
  { age, me }: Pick<MatchView, 'age' | 'me'>,
): { readonly title: string; readonly rises: readonly LifePillar[] } => {
  switch (kind) {
    case 'family':
      return { title: '家族みんなの出来事', rises: [] };
    case 'item':
      return me.hand.length < HAND.max
        ? { title: 'アイテムを1つもらう', rises: [] }
        : { title: 'アイテムがいっぱい。代わりにお金', rises: ['money'] };
    case 'pay':
      return {
        title: `${age < ADULT ? 'おこづかい' : 'お給料'}をもらう`,
        rises: ['money'],
      };
    case 'study':
      return { title: '目標に役立つ得意が育つ', rises: [] };
    case 'happening':
      return { title: 'いいことか、悪いことが起きる', rises: [] };
    default:
      return { title: 'のんびり、ひと休み', rises: ['freeTime'] };
  }
};

export const stopsOf = (
  { task, age, me }: Pick<MatchView, 'task' | 'age' | 'me'>,
  catalog: LifeCatalog,
): Stop[] =>
  task.kind !== 'chooseSpot'
    ? []
    : task.reachable.map(({ square, kind, sceneId, follows, meets, path }) => {
        const spot = { square, kind, follows, meets, path };
        const place = placeOfSquare(square);
        if (sceneId === undefined || kind === 'family') {
          return { ...spot, place, ...effectOf(kind, { age, me }) };
        }
        const { title, choices } = findScene(catalog, sceneId);
        const ups = choices.flatMap((choice) => swayOf(choice).up ?? []);
        const waysTo = (pillar: LifePillar) =>
          ups.filter((up) => up === pillar).length;
        const rises = [...new Set(ups)].sort((a, b) => waysTo(b) - waysTo(a));
        return { ...spot, place, title, rises: rises.slice(0, 2) };
      });

/** 1マスずつ進んでいる途中。仕様033。 */
export interface Walk {
  /** 今いるマス。 */
  readonly at: number;
  /** 残りの数。 */
  readonly left: number;
  /** 次に進めるマス。 */
  readonly next: readonly number[];
  /** ここから、残りの数で止まれるマスと、そこまでの道。 */
  readonly ends: readonly Landing[];
  /** 今いるマスに、止まってよい。 */
  readonly canStop: boolean;
}

/** 選んだ道を、出た目の分だけたどる。 */
export const walkOf = (
  spots: readonly Spot[],
  from: number,
  roll: number,
  trail: readonly number[],
): Walk => {
  const at = trail.at(-1) ?? from;
  const left = Math.max(0, roll - trail.length);
  const before = [from, ...trail].at(-2);
  const { follows = false, calls = false } =
    spots.find(({ square }) => square === at) ?? {};
  return {
    at,
    left,
    next:
      left > 0 ? nextSquares(at, trail.length > 0 ? before : undefined) : [],
    ends:
      left > 0
        ? reachableFrom(
            spots,
            at,
            left,
            trail.length > 0 ? before : undefined,
          ).filter(
            // 目が足りずに、元のマスへ戻ることはない。
            ({ square, path }) =>
              path.length > 0 && (square !== from || path.length <= left),
          )
        : [],
    canStop: left === 0 || follows || calls,
  };
};

/** 地図に並ぶマス。仕様031、032。 */
export interface TownSquare {
  readonly square: number;
  readonly kind: SquareKind;
  /** 自分の「あの日の続き」がある。ほかの人の番では、わからない。 */
  readonly follows: boolean;
}

export const squaresOf = ({
  task,
  board,
}: Pick<MatchView, 'task' | 'board'>): TownSquare[] =>
  board.kinds.map((kind, square) => {
    const spot =
      task.kind === 'chooseSpot'
        ? task.spots.find((each) => each.square === square)
        : undefined;
    return {
      square,
      kind: spot?.kind ?? kind,
      follows: spot?.follows ?? false,
    };
  });

/** その記録で止まった後に、全員がいるマス。 */
export const whereabouts = (
  { records, order }: Pick<MatchView, 'records' | 'order'>,
  upTo: number,
): Readonly<Record<SiblingId, number>> =>
  records.slice(0, upTo + 1).reduce<Record<SiblingId, number>>(
    (all, record) => {
      if (record.type !== 'landed') return all;
      const { sibling, square, used } = record;
      const from = all[sibling] ?? HOME;
      return {
        ...all,
        ...(used?.card === 'swap' && { [used.to]: from }),
        [sibling]: square,
      };
    },
    Object.fromEntries(order.map((id) => [id, HOME])),
  );
