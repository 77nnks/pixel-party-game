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
import type {
  Choice,
  LifePillars,
} from '../../src/domain/life-catalog/types.ts';
import { read } from '../../src/domain/match/match.ts';
import type {
  MatchContext,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  chooseUnread as choose,
  finishEvent,
  advanceTo,
  begin,
  catalogOf,
  choice,
  contextOf,
  familyScene,
  fullScenes,
  withPillars,
} from '../../tests/match-fixture.ts';

interface GuideWorld extends World {
  match: MatchState;
  setup: MatchContext;
  guide: TurnGuide;
  owner: string;
  turns: TurnGuide[];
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
    // 番の人が何を選ぶかを読む間だけ、することがある。仕様024。
    assert.match(guide.action, new RegExp(owner));
    this.match = read(this.match, id, null, this.setup);
    assert.equal(guideFor(this, id).isMyMove, false);
  }
});

Given(
  '2人の「ふつう」の対戦で、同じ人の番が続けて来る',
  function (this: GuideWorld) {
    this.setup = contextOf();
    this.match = advanceTo(begin(2, this.setup, 'normal'), 15, this.setup);
    this.turns = [];
    for (let i = 0; i < 3; i += 1) {
      const { turn } = viewFor(this.match, 'あき');
      assert.ok(turn);
      this.turns.push(guideFor(this, 'あき'));
      this.match = finishEvent(
        choose(this.match, turn.sibling, 'はい', this.setup),
        this.setup,
      );
    }
    assert.equal(this.turns[1]?.who, this.turns[2]?.who);
  },
);
Then('2つ目の番も、新しい番だとわかる', function (this: GuideWorld) {
  const [, first, second] = this.turns;
  assert.ok(first?.sceneId && second?.sceneId);
  assert.notEqual(first.sceneId, second.sceneId);
});

// ---- 自分に起きたこと ----

/** 5歳の家族の場面で、全員が同じ道を選んで結果が出た対戦。 */
const afterResult = (
  id: string,
  pillars: Partial<LifePillars>,
  more: Partial<Choice> = {},
  before: Partial<LifePillars> = {},
) => {
  const option = choice('働く', {
    aftermaths: [{ tone: 'good', text: '店が大きくなった', pillars }],
    ...more,
  });
  const context = contextOf(
    catalogOf([familyScene(5, [option]), ...fullScenes]),
  );
  let match = withPillars(advanceTo(begin(3, context), 5, context), id, before);
  for (const sibling of match.siblings) {
    match = choose(match, sibling.id, option.id, context);
  }
  return match;
};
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
    this.owner = id;
    this.match = afterResult(id, { work, money: -money }, { grows: ['study'] });
  },
);
Given(
  '{string} が、仕事が {int} のときに、仕事が {int} 上がる結果になった',
  function (this: GuideWorld, id: string, before: number, work: number) {
    this.owner = id;
    this.match = afterResult(id, { work }, {}, { work: before, love: 0 });
  },
);
/** `id` の端末に届く記録から、`owner` の結果の変化を読む。 */
const seenBy = ({ match, owner }: GuideWorld, id: string): LifeChange[] => {
  const record = viewFor(match, id).records.find(
    ({ type, sibling }) => type === 'chose' && sibling === owner,
  );
  assert.ok(record?.type === 'chose');
  assert.equal(record.changes !== undefined, id === owner);
  return changesOf(record, id);
};
Then(
  '{string} には {string} だけが見える',
  function (this: GuideWorld, id: string, change: string) {
    assert.deepEqual(
      seenBy(this, id).map(({ text }) => text),
      [change],
    );
  },
);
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
      path: { skill: 'craft', dream: 'own-shop', stage: 4, encores: 0 },
      pillars: {
        work: total - 25,
        money: 4,
        love: 3,
        siblings: 2,
        freeTime: 1,
      },
      dream: 15,
      total,
      rank,
    });
    this.results = [life(a, low, 2), life(b, high, 1)];
  },
);
When('結果発表を1段ずつ進める', function (this: GuideWorld) {
  this.steps = CEREMONY.map((_, at) => ceremonyAt(this.results, at));
});
Then('5 つの柱、夢、順位の順に見える', function (this: GuideWorld) {
  assert.deepEqual(CEREMONY.slice(5), ['dream', 'rank']);
  assert.deepEqual(
    this.steps.map(([row]) => row?.parts.length),
    [1, 2, 3, 4, 5, 6, 6],
  );
});
Then('夢を見せるまで、夢の点は合計に入らない', function (this: GuideWorld) {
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
