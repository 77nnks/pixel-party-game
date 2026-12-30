import type { LifePath } from '../domain/match/life-path.ts';
import {
  type LifeScore,
  rankByHappiness,
  scoreLife,
} from '../domain/match/happiness.ts';
import type { MatchState } from '../domain/match/match-state.ts';
import type { SiblingId } from '../domain/shared/types.ts';

export interface LifeResult extends LifeScore {
  readonly id: SiblingId;
  readonly name: string;
  readonly path: LifePath;
  readonly rank: number;
}

/** 全員の点と順位。対戦が終わるまではnull。 */
export function resultsOf(state: MatchState): LifeResult[] | null {
  if (state.phase.kind !== 'finished') return null;
  const scores = state.siblings.map(({ id, name, path, pillars }) => {
    if (!path) throw new Error('進路がありません');
    return { id, name, path, ...scoreLife(pillars, path.stage) };
  });
  const ranks = rankByHappiness(scores.map(({ total }) => total));
  return scores.map((score, i) => ({ ...score, rank: ranks[i] ?? 0 }));
}
