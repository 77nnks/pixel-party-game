import { describe, expect, it } from 'vitest';
import type { LifePillars } from '../life-catalog/types.ts';
import {
  changePillar,
  dreamPoints,
  pillarPoints,
  rankByHappiness,
  scoreLife,
} from './happiness.ts';

const pillars = (changes: Partial<LifePillars>): LifePillars => ({
  work: 0,
  money: 0,
  love: 0,
  siblings: 0,
  freeTime: 0,
  ...changes,
});

describe('暮らしの柱', () => {
  it.each([
    [4, 2, 6],
    [9, 3, 10],
    [1, -3, 0],
  ])('%i から %i 動くと %i になる', (before, change, after) => {
    const changed = changePillar(pillars({ work: before }), 'work', change);

    expect(changed).toEqual(pillars({ work: after }));
  });

  it('元の柱は書き換えない', () => {
    const before = pillars({ work: 4 });
    changePillar(before, 'work', 2);

    expect(before.work).toBe(4);
  });
});

describe('幸せ点', () => {
  it('段階が上がるほど、1段階で増える点は大きくならない', () => {
    const points = Array.from({ length: 11 }, (_, level) =>
      pillarPoints(level),
    );
    const gains = points.slice(1).map((point, i) => point - (points[i] ?? 0));

    expect(points).toEqual([0, 3, 6, 9, 11, 13, 15, 16, 17, 18, 19]);
    expect(gains).toEqual([...gains].sort((a, b) => b - a));
  });

  it.each([-1, 11, 1.5])('段階 %d は受け付けない', (level) => {
    expect(() => pillarPoints(level)).toThrow(RangeError);
  });

  it.each([
    [0, 0],
    [1, 3],
    [2, 6],
    [3, 10],
    [4, 15],
  ])('夢の段階が %i なら %i 点', (stage, points) => {
    expect(dreamPoints(stage)).toBe(points);
  });

  it('夢の段階は、0から4まで', () => {
    expect(() => dreamPoints(5)).toThrow(RangeError);
  });

  it('柱と夢の内訳と合計を返す', () => {
    expect(scoreLife(pillars({ work: 5, freeTime: 5 }), 3)).toEqual({
      pillars: pillars({ work: 13, freeTime: 13 }),
      dream: 10,
      total: 36,
    });
  });
});

describe('順位', () => {
  it.each([
    [
      [60, 60, 52],
      [1, 1, 3],
    ],
    [
      [60, 52, 52],
      [1, 2, 2],
    ],
    [
      [60, 60, 60],
      [1, 1, 1],
    ],
    [
      [52, 58, 65],
      [3, 2, 1],
    ],
  ])('合計が %j なら順位は %j', (totals, ranks) => {
    expect(rankByHappiness(totals)).toEqual(ranks);
  });
});
