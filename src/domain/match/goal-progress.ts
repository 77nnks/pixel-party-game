import type { LifeGoal, LifeLength } from '../life-catalog/types.ts';
import type { GoalProgress } from './happiness.ts';
import type { Sibling } from './match-state.ts';

const ALMOST = 0.75;
const HALFWAY = 0.5;

/** 柱と得意が、目標の段階にどれだけ近いかの平均で決める（仮）。仕様007。 */
export function progressOf(
  goal: LifeGoal,
  { pillars, skills }: Pick<Sibling, 'pillars' | 'skills'>,
  lifeLength: LifeLength,
): GoalProgress {
  const pillar = Math.min(
    1,
    pillars[goal.pillar] / goal.pillarLevel[lifeLength],
  );
  const skill = Math.min(1, skills[goal.skill] / goal.skillLevel[lifeLength]);
  const reached = (pillar + skill) / 2;
  if (reached === 1) return 'achieved';
  if (reached >= ALMOST) return 'almost';
  return reached >= HALFWAY ? 'halfway' : 'little';
}
