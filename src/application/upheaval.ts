import type { LifePillar, Upheaval } from '../domain/life-catalog/types.ts';
import { upheavals } from '../domain/life-catalog/upheavals.ts';
import type { Side } from '../domain/match/match-state.ts';
import { UPHEAVAL } from '../domain/match/upheaval.ts';
import { describeChanges, type LifeChange } from './life-change.ts';

export const SIDE_NAMES: Readonly<Record<Side, string>> = {
  join: '力を合わせる',
  slip: '抜け駆けする',
};

export const upheavalOf = (id: string): Upheaval => {
  const found = upheavals.find((each) => each.id === id);
  if (!found) throw new Error(`大事件がありません: ${id}`);
  return found;
};

export interface Stakes {
  readonly success: readonly LifeChange[];
  readonly failure: readonly LifeChange[];
}

/** 選ぶ前に見せる、うまくいったときと、いかなかったときの損得。仕様030。 */
export const stakesOf = (pillar: LifePillar, side: Side): Stakes => {
  const changes = (result: 'success' | 'failure'): LifeChange[] => {
    const effect = UPHEAVAL[result][side];
    return [
      ...describeChanges({ [pillar]: effect.pillar }, []),
      ...(effect.weakest > 0
        ? [
            {
              text: `いちばん低い柱 ${'▲'.repeat(effect.weakest)}`,
              direction: 'up' as const,
            },
          ]
        : []),
      ...describeChanges({ siblings: effect.siblings }, []),
    ];
  };
  return { success: changes('success'), failure: changes('failure') };
};
