import type {
  LifeCatalog,
  LifePillar,
  SquareKind,
} from '../domain/life-catalog/types.ts';
import type { Place } from '../domain/life-catalog/script.ts';
import { type Direction, HOME, RING } from '../domain/match/board.ts';
import { swayOf } from '../domain/match/price.ts';
import { HAND } from '../domain/match/cards.ts';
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

/** マスのある場所。 */
export const placeOfSquare = (square: number): Place =>
  RING[Math.floor(square / 2)] ?? 'living-room';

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
  readonly direction: Direction;
}

export const DIRECTIONS: Readonly<Record<Direction, string>> = {
  right: '右回りで',
  left: '左回りで',
  stay: '動かずに',
};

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
    : task.reachable.map(
        ({ square, kind, sceneId, follows, meets, direction }) => {
          const spot = { square, kind, follows, meets, direction };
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
        },
      );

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
