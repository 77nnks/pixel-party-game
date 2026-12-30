import type { LifeGoal, LifePillar, Skill } from './types.ts';

/** かなえる条件の段階（仮）。長い人生ほど高くなる。シミュレーションで難しさをそろえる。 */
const goal = (
  id: string,
  name: string,
  description: string,
  pillar: LifePillar,
  pillarLevel: number,
  skill: Skill,
  skillLevel: number,
): LifeGoal => ({
  id,
  name,
  description,
  pillar,
  skill,
  pillarLevel: {
    short: pillarLevel,
    normal: Math.min(10, pillarLevel + 1),
    long: Math.min(10, pillarLevel + 3),
  },
  skillLevel: {
    short: skillLevel + 1,
    normal: skillLevel + 3,
    long: skillLevel + 6,
  },
});

export const goals: readonly LifeGoal[] = [
  goal(
    'own-shop',
    '自分の店を持つ',
    '仕事を充実させ、ものづくりを育てる',
    'work',
    8,
    'craft',
    4,
  ),
  goal(
    'world-stage',
    '広い世界で活躍する',
    '仕事を充実させ、学びを育てる',
    'work',
    8,
    'study',
    4,
  ),
  goal(
    'big-house',
    'みんなが集まる大きな家を建てる',
    'お金をため、人づきあいを育てる',
    'money',
    8,
    'social',
    2,
  ),
  goal(
    'warm-home',
    'にぎやかな家庭を築く',
    '恋愛と家族を大事にし、人づきあいを育てる',
    'love',
    10,
    'social',
    5,
  ),
  goal(
    'family-pillar',
    'きょうだいの支えになる',
    'きょうだい仲を深め、人づきあいを育てる',
    'siblings',
    10,
    'social',
    4,
  ),
  goal(
    'lifelong-hobby',
    '好きなことを一生続ける',
    '自分の時間を大事にし、表現を育てる',
    'freeTime',
    10,
    'expression',
    4,
  ),
];
