import {
  LIFE_PILLARS,
  type LifeCatalog,
  type LifePillar,
  type Skill,
} from '../domain/life-catalog/types.ts';
import { findScene } from '../domain/match/scenes.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import { SKILL_NAMES } from './choice-note.ts';

export const PILLAR_NAMES: Readonly<Record<LifePillar, string>> = {
  work: '仕事',
  money: 'お金',
  love: '恋愛と家族',
  siblings: 'きょうだい仲',
  freeTime: '自分の時間',
};

export interface LifeChange {
  readonly text: string;
  readonly direction: 'up' | 'down';
}

/** 柱と得意の動きを、短い言葉にする。 */
export const describeChanges = (
  pillars: Partial<Readonly<Record<LifePillar, number>>>,
  grows: readonly Skill[],
): LifeChange[] => [
  ...LIFE_PILLARS.flatMap((pillar): LifeChange[] => {
    const change = pillars[pillar] ?? 0;
    if (change === 0) return [];
    const mark = (change > 0 ? '▲' : '▼').repeat(Math.abs(change));
    return [
      {
        text: `${PILLAR_NAMES[pillar]} ${mark}`,
        direction: change > 0 ? 'up' : 'down',
      },
    ];
  }),
  ...[...new Set(grows)].map((skill): LifeChange => ({
    text: `${SKILL_NAMES[skill]}が育った`,
    direction: 'up',
  })),
];

/** 自分の結果で変わったこと。ほかの人の分は、結果発表まで見せない。仕様021、007。 */
export function changesOf(
  record: LifeRecord,
  me: SiblingId,
  catalog: LifeCatalog,
): LifeChange[] {
  if (record.type !== 'chose' || record.sibling !== me) return [];
  const choice = findScene(catalog, record.sceneId).choices.find(
    ({ id }) => id === record.choiceId,
  );
  const path =
    record.support === 'missed' ? (choice?.claim?.otherwise ?? choice) : choice;
  const aftermath = path?.aftermaths.find(({ text }) => text === record.text);
  return path && aftermath
    ? describeChanges(aftermath.pillars, path.grows)
    : [];
}
