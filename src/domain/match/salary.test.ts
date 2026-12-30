import { describe, expect, it } from 'vitest';
import { directions, dreams } from '../life-catalog/paths.ts';
import type { Milestone } from '../shared/types.ts';
import { headFor } from './life-path.ts';
import { salaryOf } from './salary.ts';

const catalog = { directions, dreams };
const payOf = (dream: string, stage: number, age: Milestone, roll: number) =>
  salaryOf(
    { ...headFor(null, dream, 18, catalog), stage },
    age,
    catalog,
    () => roll,
  );

describe('給料', () => {
  it('夢を決めるまでは、だれでも同じおこづかい', () => {
    const child = headFor(null, 'body', 5, catalog);

    expect(salaryOf(child, 15, catalog, () => 0.9)).toEqual({ money: 1 });
    expect(salaryOf(null, 5, catalog, () => 0.9)).toEqual({ money: 1 });
  });

  it('夢が進むほど上がる', () => {
    const pays = [0, 1, 2, 3, 4].map(
      (stage) => payOf('architect', stage, 30, 0.9).money,
    );

    expect(pays).toEqual([1, 1, 1, 2, 3]);
  });

  it('スポーツ選手は、45歳から下がる', () => {
    expect(payOf('athlete', 4, 30, 0).money).toBe(5);
    expect(payOf('athlete', 4, 45, 0).money).toBe(3);
    expect(payOf('athlete', 0, 45, 0).money).toBe(1);
  });

  it('歌手と社長は、当たり外れがある', () => {
    expect(payOf('singer', 3, 30, 0).money).toBe(0);
    expect(payOf('singer', 3, 30, 0.9).money).toBe(4);
    expect(payOf('president', 4, 30, 0).money).toBe(-1);
  });

  it('お金のほかの柱も動く仕事がある', () => {
    expect(payOf('climber', 2, 30, 0.5)).toEqual({ money: 1, freeTime: 2 });
    expect(payOf('doctor', 4, 30, 0.4)).toEqual({ money: 3, freeTime: -1 });
    expect(payOf('doctor', 4, 30, 0.6)).toEqual({ money: 3 });
  });
});
