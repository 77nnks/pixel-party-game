import type { Keepsake, LifeCatalog } from '../life-catalog/types.ts';
import type { LifeRecord } from '../match/match-state.ts';
import { findChoice, findScene } from '../match/scenes.ts';
import type { Milestone, SiblingId } from '../shared/types.ts';

/** 1人の棚に置ける品の数。仕様013。 */
export const SHELF = 5;

/** 実家の居間に残った、だれかの品。 */
export interface Memento extends Keepsake {
  readonly owner: SiblingId;
  readonly milestone: Milestone;
  /** そのとき進んだ道と、起きたこと。 */
  readonly path: string;
  readonly text: string;
}

/** 1人分の場所。棚に入りきらない古い品は、思い出の箱に入る。 */
export interface Corner {
  readonly owner: SiblingId;
  readonly shelf: readonly Memento[];
  readonly box: readonly Memento[];
}

const mementoOf = (
  record: LifeRecord,
  catalog: LifeCatalog,
): readonly Memento[] => {
  if (record.type !== 'chose') return [];
  const choice = findChoice(
    findScene(catalog, record.sceneId),
    record.choiceId,
  );
  const way =
    record.support === 'missed' && choice.claim
      ? choice.claim.otherwise
      : choice;
  return way.keepsake
    ? [
        {
          ...way.keepsake,
          owner: record.sibling,
          milestone: record.milestone,
          path: record.path,
          text: record.text,
        },
      ]
    : [];
};

/** 記録から、居間に置かれている品を求める。品を選んだ節目の、次の節目から置かれている。 */
export function livingRoomAt(
  siblings: readonly SiblingId[],
  records: readonly LifeRecord[],
  age: number,
  catalog: LifeCatalog,
): Corner[] {
  const mementos = records
    .filter(({ milestone }) => milestone < age)
    .flatMap((record) => mementoOf(record, catalog));
  return siblings.map((owner) => {
    const mine = mementos.filter((memento) => memento.owner === owner);
    const kept = Math.max(0, mine.length - SHELF);
    return { owner, box: mine.slice(0, kept), shelf: mine.slice(kept) };
  });
}
