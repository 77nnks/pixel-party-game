import {
  LIFE_PILLARS,
  type LifePillar,
  type LifePillars,
} from '../life-catalog/types.ts';

const MAX_LEVEL = 10;

/** 柱の段階（0〜10）ごとの幸せ点。仕様007の表。 */
const POINTS_BY_LEVEL = [0, 3, 6, 9, 11, 13, 15, 16, 17, 18, 19] as const;

const GOAL_POINTS = {
  achieved: 15,
  almost: 10,
  halfway: 5,
  little: 0,
} as const;

/** 人生の目標が、どこまで進んだか。 */
export type GoalProgress = keyof typeof GOAL_POINTS;

export interface LifeScore {
  readonly pillars: LifePillars;
  readonly goal: number;
  readonly total: number;
}

export function changePillar(
  pillars: LifePillars,
  pillar: LifePillar,
  change: number,
): LifePillars {
  const level = Math.min(MAX_LEVEL, Math.max(0, pillars[pillar] + change));
  return { ...pillars, [pillar]: level };
}

export function pillarPoints(level: number): number {
  const points = POINTS_BY_LEVEL[level];
  if (points === undefined) {
    throw new RangeError(`柱の段階は0から${MAX_LEVEL}の整数です: ${level}`);
  }
  return points;
}

export function goalPoints(progress: GoalProgress): number {
  return GOAL_POINTS[progress];
}

export function scoreLife(
  levels: LifePillars,
  progress: GoalProgress,
): LifeScore {
  const pillars = {
    work: pillarPoints(levels.work),
    money: pillarPoints(levels.money),
    love: pillarPoints(levels.love),
    siblings: pillarPoints(levels.siblings),
    freeTime: pillarPoints(levels.freeTime),
  };
  const goal = goalPoints(progress);
  const total = LIFE_PILLARS.reduce((sum, key) => sum + pillars[key], goal);
  return { pillars, goal, total };
}

/** 合計の点から順位を求める。同じ点なら同じ順位になる。 */
export function rankByHappiness(totals: readonly number[]): number[] {
  return totals.map(
    (total) => 1 + totals.filter((other) => other > total).length,
  );
}
