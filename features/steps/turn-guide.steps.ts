import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import {
  CEREMONY,
  ceremonyAt,
  type CeremonyRow,
} from '../../src/application/ceremony.ts';
import {
  changesOf,
  type LifeChange,
} from '../../src/application/life-change.ts';
import type { LifeResult } from '../../src/application/results.ts';
import {
  type TurnGuide,
  turnGuideOf,
} from '../../src/application/turn-guide.ts';
import type { LifeCatalog } from '../../src/domain/life-catalog/types.ts';
import { choose } from '../../src/domain/match/match.ts';
import type {
  LifeRecord,
  MatchContext,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  advanceTo,
  begin,
  catalogOf,
  choice,
  contextOf,
  familyScene,
} from '../../tests/match-fixture.ts';

interface GuideWorld extends World {
  match: MatchState;
  setup: MatchContext;
  guide: TurnGuide;
  record: LifeRecord;
  catalog: LifeCatalog;
  results: LifeResult[];
  steps: CeremonyRow[][];
}

const namesIn = ({ match }: GuideWorld) => match.siblings.map(({ id }) => id);
const guideFor = ({ match, setup }: GuideWorld, id: string) =>
  turnGuideOf(viewFor(match, id), { kind: 'now' }, setup.catalog);
const textOf = ({ title, action }: TurnGuide) => `${title} ${action}`;

Given(
  '{string} と {string} と {string} の対戦が、家族の場面を選ぶところである',
  function (this: GuideWorld, a: string, b: string, c: string) {
    this.setup = contextOf();
    this.match = advanceTo(begin(3, this.setup), 5, this.setup);
    assert.deepEqual(namesIn(this), [a, b, c]);
  },
);
Given(
  '{string} と {string} と {string} の対戦が、1人ずつの場面である',
  function (this: GuideWorld, a: string, b: string, c: string) {
    this.setup = contextOf();
    this.match = advanceTo(begin(3, this.setup), 15, this.setup);
    assert.deepEqual(namesIn(this), [a, b, c]);
  },
);
When(
  '{string} と {string} だけが、先に選び終える',
  function (this: GuideWorld, a: string, b: string) {
    for (const id of [a, b]) {
      const { task } = viewFor(this.match, id);
      assert.ok(task.kind === 'chooseScene');
      const scene = this.setup.catalog.scenes.find(
        (each) => each.id === task.sceneId,
      );
      const option = scene?.choices.find(({ claim }) => !claim);
      assert.ok(option);
      this.match = choose(this.match, id, option.id, this.setup);
    }
  },
);
When('{string} の画面を見る', function (this: GuideWorld, id: string) {
  this.guide = guideFor(this, id);
});
Then(
  '帯に {string} と {string} が見える',
  function (this: GuideWorld, a: string, b: string) {
    for (const word of [a, b]) assert.ok(textOf(this.guide).includes(word));
  },
);
Then(
  '帯に {string} が見え、{string} は見えない',
  function (this: GuideWorld, a: string, b: string) {
    assert.ok(textOf(this.guide).includes(a));
    assert.ok(!textOf(this.guide).includes(b));
  },
);
Then(
  '{string} が操作する番だとわかる',
  function (this: GuideWorld, id: string) {
    assert.equal(guideFor(this, id).isMyMove, true);
  },
);
Then(
  '{string} は見ているだけだとわかる',
  function (this: GuideWorld, id: string) {
    assert.equal(guideFor(this, id).isMyMove, false);
  },
);
Then(
  '番の人の帯には {string} が見える',
  function (this: GuideWorld, text: string) {
    const owner = viewFor(this.match, 'あき').turn?.sibling ?? '';
    const guide = guideFor(this, owner);
    assert.equal(guide.title, text);
    assert.ok(guide.isMyMove && guide.isTurn);
  },
);
Then('ほかの人の帯には、番の人の名前が見える', function (this: GuideWorld) {
  const owner = viewFor(this.match, 'あき').turn?.sibling ?? '';
  for (const { id } of this.match.siblings) {
    if (id === owner) continue;
    const guide = guideFor(this, id);
    assert.equal(guide.title, `${owner}の番`);
    assert.equal(guide.isMyMove, false);
  }
});

// ---- 自分に起きたこと ----

Given(
  '{string} が、仕事が {int} 上がり、お金が {int} 下がり、{string} が育つ結果になった',
  function (
    this: GuideWorld,
    id: string,
    work: number,
    money: number,
    skill: string,
  ) {
    assert.equal(skill, '学び');
    const text = '店が大きくなった';
    const option = choice('働く', {
      grows: ['study'],
      aftermaths: [
        { tone: 'soso', text: '変わらない', pillars: {} },
        { tone: 'good', text, pillars: { work, money: -money } },
      ],
    });
    const scene = familyScene(18, [option]);
    this.catalog = catalogOf([scene]);
    this.record = {
      type: 'chose',
      sibling: id,
      milestone: 18,
      sceneId: scene.id,
      choiceId: option.id,
      path: option.label,
      tone: 'good',
      text,
      support: 'none',
    };
  },
);
const seenBy = ({ record, catalog }: GuideWorld, id: string): LifeChange[] =>
  changesOf(record, id, catalog);
Then(
  '{string} には {string} と {string} と {string} が見える',
  function (this: GuideWorld, id: string, a: string, b: string, c: string) {
    assert.deepEqual(
      seenBy(this, id).map(({ text }) => text),
      [a, b, c],
    );
  },
);
Then('{string} には何も見えない', function (this: GuideWorld, id: string) {
  assert.deepEqual(seenBy(this, id), []);
});

// ---- 結果発表 ----

Given(
  '{string} が合計 {int} 点、{string} が合計 {int} 点で終わった',
  function (this: GuideWorld, a: string, low: number, b: string, high: number) {
    const life = (id: string, total: number, rank: number): LifeResult => ({
      id,
      name: id,
      goalId: '',
      progress: 'achieved',
      pillars: {
        work: total - 25,
        money: 4,
        love: 3,
        siblings: 2,
        freeTime: 1,
      },
      goal: 15,
      total,
      rank,
    });
    this.results = [life(a, low, 2), life(b, high, 1)];
  },
);
When('結果発表を1段ずつ進める', function (this: GuideWorld) {
  this.steps = CEREMONY.map((_, at) => ceremonyAt(this.results, at));
});
Then('5 つの柱、目標、順位の順に見える', function (this: GuideWorld) {
  assert.deepEqual(CEREMONY.slice(5), ['goal', 'rank']);
  assert.deepEqual(
    this.steps.map(([row]) => row?.parts.length),
    [1, 2, 3, 4, 5, 6, 6],
  );
});
Then('目標を見せるまで、目標の点は合計に入らない', function (this: GuideWorld) {
  assert.deepEqual(
    this.steps.slice(4, 6).map(([row]) => row?.total),
    [45, 60],
  );
});
Then(
  '最後の段で初めて {string} が 1 位だとわかる',
  function (this: GuideWorld, winner: string) {
    const last = this.steps.at(-1);
    for (const step of this.steps.slice(0, -1)) {
      assert.ok(step.every(({ rank }) => rank === null));
    }
    assert.equal(last?.find(({ rank }) => rank === 1)?.id, winner);
  },
);
