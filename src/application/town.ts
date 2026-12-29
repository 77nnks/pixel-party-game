import type { LifeCatalog, LifePillar } from '../domain/life-catalog/types.ts';
import type { Place } from '../domain/life-catalog/script.ts';
import { type Direction, SQUARES } from '../domain/match/board.ts';
import { swayOf } from '../domain/match/price.ts';
import { findScene } from '../domain/match/scenes.ts';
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

/** 止まれるマスの札。 */
export interface Stop {
  readonly sceneId: string;
  readonly place: Place;
  /** 起きそうなこと。 */
  readonly title: string;
  /** 伸びそうな柱。伸びる道が多いものから2つまで。 */
  readonly rises: readonly LifePillar[];
  readonly follows: boolean;
  readonly meets: readonly SiblingId[];
  readonly square?: number;
  /** どちらへ回るか。前の版で始めた番には、ない。 */
  readonly direction?: Direction;
}

export const DIRECTIONS: Readonly<Record<Direction, string>> = {
  right: '右回りで',
  left: '左回りで',
  stay: '動かずに',
};

export const stopsOf = (
  { task }: Pick<MatchView, 'task'>,
  catalog: LifeCatalog,
): Stop[] =>
  task.kind !== 'chooseSpot'
    ? []
    : task.reachable.map((spot) => {
        const { sceneId } = spot;
        const {
          title,
          place = 'living-room',
          choices,
        } = findScene(catalog, sceneId);
        const ups = choices.flatMap((choice) => swayOf(choice).up ?? []);
        const waysTo = (pillar: LifePillar) =>
          ups.filter((up) => up === pillar).length;
        const rises = [...new Set(ups)].sort((a, b) => waysTo(b) - waysTo(a));
        return {
          ...spot,
          place,
          title,
          rises: rises.slice(0, 2),
        };
      });

/** 地図に並ぶマス。仕様031。 */
export interface TownSquare {
  readonly square: number;
  readonly isOpen: boolean;
  /** 自分の「あの日の続き」がある。ほかの人の番では、わからない。 */
  readonly follows: boolean;
}

export const squaresOf = ({
  task,
  board,
}: Pick<MatchView, 'task' | 'board'>): TownSquare[] =>
  Array.from({ length: SQUARES }, (_, square) => ({
    square,
    isOpen: board.open.includes(square),
    follows:
      task.kind === 'chooseSpot' &&
      task.spots.some((spot) => spot.square === square && spot.follows),
  }));
