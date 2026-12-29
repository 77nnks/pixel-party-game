import type { LifeCatalog, LifePillar } from '../domain/life-catalog/types.ts';
import type { Place } from '../domain/life-catalog/script.ts';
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

/** 地図に出す、行き先の札。 */
export interface Stop {
  readonly sceneId: string;
  readonly place: Place;
  /** 起きそうなこと。 */
  readonly title: string;
  /** 伸びそうな柱。伸びる道が多いものから2つまで。 */
  readonly rises: readonly LifePillar[];
  readonly follows: boolean;
  readonly meets: readonly SiblingId[];
}

export const stopsOf = (
  { task }: Pick<MatchView, 'task'>,
  catalog: LifeCatalog,
): Stop[] =>
  task.kind !== 'chooseSpot'
    ? []
    : task.spots.map(({ sceneId, follows, meets }) => {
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
          sceneId,
          place,
          title,
          rises: rises.slice(0, 2),
          follows,
          meets,
        };
      });

/** 今いる場所。この節目に出かけた所か、まだなら、わが家。 */
export const whereabouts = (
  { records, age, order }: Pick<MatchView, 'records' | 'age' | 'order'>,
  catalog: LifeCatalog,
): { readonly id: SiblingId; readonly place: Place }[] =>
  order.map((id) => {
    const last = records.findLast(
      (record) =>
        record.type === 'chose' &&
        record.sibling === id &&
        record.milestone === age,
    );
    const place =
      last?.type === 'chose' ? findScene(catalog, last.sceneId).place : null;
    return { id, place: place ?? 'living-room' };
  });
