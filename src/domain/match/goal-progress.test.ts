import { expect, it } from 'vitest';
import { begin, find, withPillars } from '../../../tests/match-fixture.ts';
import type { LifeGoal } from '../life-catalog/types.ts';
import { progressOf } from './goal-progress.ts';

const shop: LifeGoal = {
  id: 'shop',
  name: '自分の店を持つ',
  description: '',
  pillar: 'work',
  pillarLevel: { short: 6, normal: 7, long: 9 },
  skill: 'craft',
  skillLevel: { short: 3, normal: 5, long: 8 },
};

it.each([
  [6, 3, 'achieved'],
  [10, 3, 'achieved'],
  [6, 2, 'almost'],
  [5, 2, 'almost'],
  [10, 0, 'halfway'],
  [3, 2, 'halfway'],
  [2, 1, 'little'],
] as const)('仕事が %i、ものづくりが %i なら %s', (work, craft, progress) => {
  const sibling = find(withPillars(begin(2), 'あき', { work }), 'あき');
  const skilled = { ...sibling, skills: { ...sibling.skills, craft } };

  expect(progressOf(shop, skilled, 'short')).toBe(progress);
});

it('長い人生では、同じ育ち方でもかなわない', () => {
  const sibling = find(withPillars(begin(2), 'あき', { work: 6 }), 'あき');
  const skilled = { ...sibling, skills: { ...sibling.skills, craft: 3 } };

  expect(progressOf(shop, skilled, 'long')).not.toBe('achieved');
});
