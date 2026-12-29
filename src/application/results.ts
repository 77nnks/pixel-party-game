import type { LifeCatalog } from '../domain/life-catalog/types.ts';
import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import { progressOf } from '../domain/match/goal-progress.ts';
import {
  type GoalProgress,
  type LifeScore,
  rankByHappiness,
  scoreLife,
} from '../domain/match/happiness.ts';
import type { MatchState } from '../domain/match/match-state.ts';
import type { SiblingId } from '../domain/shared/types.ts';

export interface LifeResult extends LifeScore {
  readonly id: SiblingId;
  readonly name: string;
  readonly goalId: string;
  readonly progress: GoalProgress;
  readonly rank: number;
}

/** 全員の点と順位。対戦が終わるまではnull。 */
export function resultsOf(
  state: MatchState,
  catalog: LifeCatalog = lifeCatalog,
): LifeResult[] | null {
  if (state.phase.kind !== 'finished') return null;
  const scores = state.siblings.map((sibling) => {
    const goal = catalog.goals.find(({ id }) => id === sibling.goalId);
    if (!goal) throw new Error('目標がありません');
    const progress = progressOf(goal, sibling, state.lifeLength);
    return {
      id: sibling.id,
      name: sibling.name,
      goalId: goal.id,
      progress,
      ...scoreLife(sibling.pillars, progress),
    };
  });
  const ranks = rankByHappiness(scores.map(({ total }) => total));
  return scores.map((score, i) => ({ ...score, rank: ranks[i] ?? 0 }));
}
