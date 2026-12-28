import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import type { LifePillars } from '../../src/domain/life-catalog/types.ts';
import {
  changePillar,
  goalPoints,
  type GoalProgress,
  rankByHappiness,
  scoreLife,
} from '../../src/domain/match/happiness.ts';

interface HappinessWorld extends World {
  pillars: LifePillars;
  points: number;
  progress: GoalProgress;
  totals: Map<string, number>;
  ranks: Map<string, number>;
}

const NO_PILLARS: LifePillars = {
  work: 0,
  money: 0,
  love: 0,
  siblings: 0,
  freeTime: 0,
};

const PROGRESS: Readonly<Record<string, GoalProgress>> = {
  かなった: 'achieved',
  あと一歩だった: 'almost',
  半分まで進んだ: 'halfway',
  ほとんど進まなかった: 'little',
};

Given(
  '{string} の仕事の柱は {int} である',
  function (this: HappinessWorld, _name: string, work: number) {
    this.pillars = { ...NO_PILLARS, work };
  },
);

When('仕事の柱が {int} 動く', function (this: HappinessWorld, change: number) {
  this.pillars = changePillar(this.pillars, 'work', change);
});

Then(
  '{string} の仕事の柱は {int} になる',
  function (this: HappinessWorld, _name: string, work: number) {
    assert.equal(this.pillars.work, work);
  },
);

Given(
  '仕事の柱は {int}、自分の時間の柱は {int} で、ほかは 0 である',
  function (this: HappinessWorld, work: number, freeTime: number) {
    this.pillars = { ...NO_PILLARS, work, freeTime };
  },
);

Given(
  '仕事の柱は {int} で、ほかは 0 である',
  function (this: HappinessWorld, work: number) {
    this.pillars = { ...NO_PILLARS, work };
  },
);

When('幸せ点を計算する', function (this: HappinessWorld) {
  this.points = scoreLife(this.pillars, 'little').total;
});

Then(
  '柱の幸せ点は {int} 点である',
  function (this: HappinessWorld, points: number) {
    assert.equal(this.points, points);
  },
);

Given(
  /^"([^"]*)" の目標は (かなった|あと一歩だった|半分まで進んだ|ほとんど進まなかった)$/,
  function (this: HappinessWorld, _name: string, progress: string) {
    this.progress = PROGRESS[progress] ?? assert.fail(progress);
  },
);

When('目標の点を計算する', function (this: HappinessWorld) {
  this.points = scoreLife(NO_PILLARS, this.progress).goal;
});

Then(
  '目標の点は {int} 点である',
  function (this: HappinessWorld, points: number) {
    assert.equal(this.points, points);
  },
);

Given(
  '合計は {string} が {int}、{string} が {int}、{string} が {int} である',
  function (
    this: HappinessWorld,
    a: string,
    aTotal: number,
    b: string,
    bTotal: number,
    c: string,
    cTotal: number,
  ) {
    this.totals = new Map([
      [a, aTotal],
      [b, bTotal],
      [c, cTotal],
    ]);
  },
);

Given(
  '柱の幸せ点は {string} が {int}、{string} が {int} である',
  function (
    this: HappinessWorld,
    a: string,
    aPoints: number,
    b: string,
    bPoints: number,
  ) {
    this.totals = new Map([
      [a, aPoints],
      [b, bPoints],
    ]);
  },
);

Given(
  '{string} の目標はかない、{string} の目標はほとんど進まなかった',
  function (this: HappinessWorld, a: string, b: string) {
    const add = (name: string, progress: GoalProgress) =>
      this.totals.set(
        name,
        (this.totals.get(name) ?? 0) + goalPoints(progress),
      );
    add(a, 'achieved');
    add(b, 'little');
  },
);

When('順位を決める', function (this: HappinessWorld) {
  const ranks = rankByHappiness([...this.totals.values()]);
  this.ranks = new Map(
    [...this.totals.keys()].map((name, i) => [name, ranks[i] ?? 0]),
  );
});

const assertRanks = (
  world: HappinessWorld,
  expected: Readonly<Record<string, number>>,
) => {
  assert.deepEqual(Object.fromEntries(world.ranks), expected);
};

Then(
  '{string} と {string} が {int} 位で、{string} が {int} 位である',
  function (
    this: HappinessWorld,
    a: string,
    b: string,
    first: number,
    c: string,
    rest: number,
  ) {
    assertRanks(this, { [a]: first, [b]: first, [c]: rest });
  },
);

Then(
  '順位は {string} が {int}、{string} が {int}、{string} が {int} である',
  function (
    this: HappinessWorld,
    a: string,
    aRank: number,
    b: string,
    bRank: number,
    c: string,
    cRank: number,
  ) {
    assertRanks(this, { [a]: aRank, [b]: bRank, [c]: cRank });
  },
);

Then(
  '{string} は {int} 点で {int} 位、{string} は {int} 点で {int} 位である',
  function (
    this: HappinessWorld,
    a: string,
    aTotal: number,
    aRank: number,
    b: string,
    bTotal: number,
    bRank: number,
  ) {
    assert.deepEqual(Object.fromEntries(this.totals), {
      [a]: aTotal,
      [b]: bTotal,
    });
    assertRanks(this, { [a]: aRank, [b]: bRank });
  },
);
