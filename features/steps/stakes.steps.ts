import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import {
  LIFE_PILLARS,
  type LifePillar,
  type LifePillars,
} from '../../src/domain/life-catalog/types.ts';
import { type Card, HAND } from '../../src/domain/match/cards.ts';
import { type Effort, failChance } from '../../src/domain/match/effort.ts';
import { choose, read } from '../../src/domain/match/match.ts';
import type {
  LifeRecord,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { type Milestone, MILESTONES } from '../../src/domain/shared/types.ts';
import {
  lastOf,
  personalityOf,
  playMatch,
  thinker,
} from '../../tests/computer-match.ts';
import {
  finishEvent,
  advanceTo,
  ageOf,
  begin,
  catalogOf,
  choice,
  contextOf,
  familyScene,
  find,
  fullScenes,
  plainScene,
  skipReads,
  withPillars,
} from '../../tests/match-fixture.ts';

interface StakeWorld extends World {
  state: MatchState;
  before: MatchState;
  card: Card;
  trends: (LifePillar | null)[];
}

const CARD_NAMES: Readonly<Record<string, Card>> = {
  お守り: 'charm',
  便乗: 'share',
  エール: 'yell',
  ちゃっかり: 'steal',
};
const cardOf = (name: string) => CARD_NAMES[name] ?? assert.fail(name);

const goes = (id: string, pillars: Partial<LifePillars>) =>
  choice(id, {
    aftermaths: [
      {
        tone: pillars.work && pillars.work < 0 ? 'bad' : 'good',
        text: id,
        pillars,
      },
    ],
  });
const WORK = 'はたらく';
/** どの節目でも、家族の場面と1人ずつの場面の両方で、同じ道を選べる。 */
const options = [
  goes(WORK, { work: 3 }),
  goes('少し', { work: 1 }),
  goes('失う', { work: -1 }),
  choice('はい'),
  choice('就職'),
];
const catalog = catalogOf([
  ...([5, 18, 65] as const).map((age) => familyScene(age, options)),
  ...([10, 15, 22] as const).flatMap((age) =>
    [0, 1, 2, 3].map((i) =>
      plainScene(`${age}の番${i}`, age, { choices: options }),
    ),
  ),
  ...fullScenes.filter(({ milestone }) => ![10, 15, 22].includes(milestone)),
]);
/** 偶然の値が大きいほど、全力は成功する。 */
const lucky = contextOf(catalog, () => 0.99);
const unlucky = contextOf(catalog, () => 0);
const LEVEL = 4;
const EVEN = Object.fromEntries(
  LIFE_PILLARS.map((pillar) => [pillar, LEVEL]),
) as LifePillars;

const reach = (age: Milestone): MatchState => {
  const state = advanceTo(begin(3, lucky), age, lucky);
  return {
    ...state,
    trend: null,
    // 途中の結果と、最後のひと押しに左右されないようにする。
    siblings: state.siblings.map((sibling) => ({
      ...sibling,
      pillars: EVEN,
      goalId: state.siblings[0]?.goalId ?? null,
      skills: state.siblings[0]?.skills ?? sibling.skills,
    })),
  };
};
const holding = (state: MatchState, id: string, card: Card): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id ? { ...sibling, hand: [card] } : sibling,
  ),
});
const moved = (world: StakeWorld, id: string, pillar: LifePillar) =>
  find(world.state, id).pillars[pillar] -
  find(world.before, id).pillars[pillar];
const resultOf = (
  { records }: Pick<MatchState, 'records'>,
  id: string,
): Extract<LifeRecord, { type: 'chose' }> => {
  const record = records.findLast(
    ({ type, sibling }) => type === 'chose' && sibling === id,
  );
  return record?.type === 'chose' ? record : assert.fail('結果がない');
};
/** あきが選び、ほかの人は何も動かない道を選ぶか、読まずに見る。 */
const decideAll = (
  world: StakeWorld,
  choiceId: string,
  effort: Effort,
  context = lucky,
) => {
  world.before = world.state;
  let state = choose(world.state, 'あき', choiceId, context, { effort });
  for (const id of ['はる', 'なつ']) {
    if (viewFor(state, id).task.kind === 'chooseScene') {
      state = choose(state, id, '就職', context);
    }
  }
  world.state = skipReads(state, context);
};

Given(
  '{string} が、仕事が大きく伸びる道を選ぶ',
  function (this: StakeWorld, id: string) {
    this.state = reach(18);
    assert.equal(viewFor(this.state, id).task.kind, 'chooseScene');
  },
);
Given(
  '{string} が、仕事が大きく伸びる道を {int} 歳で選ぶ',
  function (this: StakeWorld, id: string, age: Milestone) {
    // 全員が同じ幸せ点なので、いちばん低い人はいない。
    this.state = reach(age);
    assert.equal(viewFor(this.state, id).task.kind, 'chooseScene');
  },
);
When('堅実に進む', function (this: StakeWorld) {
  decideAll(this, WORK, 'steady');
});
Then(
  '{string} の仕事は {int} 上がり、恋愛と家族は {int} 下がる',
  function (this: StakeWorld, id: string, work: number, love: number) {
    assert.equal(moved(this, id, 'work'), work);
    assert.equal(moved(this, id, 'love'), -love);
  },
);
When(
  /^全力で挑んで、(成功|失敗)する$/,
  function (this: StakeWorld, result: string) {
    decideAll(this, WORK, 'all', result === '成功' ? lucky : unlucky);
    const { failed, wheel } = resultOf(this.state, 'あき');
    assert.equal(failed === true, result === '失敗');
    assert.equal(wheel?.landed, result === '成功' ? 'great' : 'fail');
    const whole = wheel?.slices.reduce((sum, { share }) => sum + share, 0);
    assert.ok(Math.abs((whole ?? 0) - 1) < 1e-9);
  },
);
Then(
  '{string} の仕事は {int} 動く',
  function (this: StakeWorld, id: string, amount: number) {
    // 柱は10で止まるので、止まる前の分だけを比べる。
    const limit = 10 - find(this.before, id).pillars.work;
    assert.equal(moved(this, id, 'work'), Math.min(limit, amount));
  },
);
Then(
  '役立つ得意が {int} 段階のほうが、{int} 段階より全力で失敗しにくい',
  function (high: number, low: number) {
    assert.ok(failChance(high) < failChance(low));
    assert.ok(failChance(high) > 0);
  },
);

Given(
  '{string} は、幸せ点がいちばん低いまま 65 歳になった',
  function (this: StakeWorld, id: string) {
    this.state = withPillars(reach(65), id, { love: 0 });
  },
);
When('{string} が堅実に進む', function (this: StakeWorld, id: string) {
  assert.equal(id, 'あき');
  decideAll(this, '就職', 'steady');
});
Then(
  '{string} のいちばん低い柱も上がる',
  function (this: StakeWorld, id: string) {
    assert.equal(moved(this, id, 'love'), 2);
    assert.equal(moved(this, 'はる', 'love'), 0);
  },
);
Then(
  'そのことは {string} だけに見える',
  function (this: StakeWorld, id: string) {
    const seen = (viewer: string) =>
      resultOf(viewFor(this.state, viewer), id).changes?.sprang;
    assert.equal(seen(id), true);
    assert.equal(seen('はる'), undefined);
  },
);

// ---- とっておき ----

Given('3人の対戦が 5 歳から始まった', function (this: StakeWorld) {
  this.state = advanceTo(begin(3, lucky), 5, lucky);
});
When('次の節目が来る', function (this: StakeWorld) {
  const next = MILESTONES[MILESTONES.indexOf(ageOf(this.state) ?? 65) + 1];
  this.state = advanceTo(this.state, next ?? 65, lucky);
});
Then(
  '{string} は、とっておきを {int} 枚持っている',
  function (this: StakeWorld, id: string, count: number) {
    const { hand } = viewFor(this.state, id).me;
    assert.equal(hand.length, count);
    assert.equal(new Set(hand).size, count);
  },
);
Then(
  '{string} には、{string} の枚数だけが見える',
  function (this: StakeWorld, viewer: string, id: string) {
    const other = viewFor(this.state, viewer).others.find(
      (each) => each.id === id,
    );
    assert.equal(other?.cards, HAND.max);
    assert.ok(other && !('hand' in other));
  },
);

Given(
  '{string} が {string} を持って、家族の場面を選ぶ',
  function (this: StakeWorld, id: string, card: string) {
    this.state = holding(reach(18), id, cardOf(card));
  },
);
When(
  '{string} が {string} を使って全力で挑む',
  function (this: StakeWorld, id: string, card: string) {
    const play = { card: cardOf(card) };
    assert.throws(
      () =>
        choose(this.state, 'なつ', WORK, unlucky, { play: { card: 'steal' } }),
      { name: 'RuleViolation' },
    );
    this.state = choose(this.state, id, WORK, unlucky, { effort: 'all', play });
  },
);
Then(
  '{string} には、{string} が使ったものは見えない',
  function (this: StakeWorld, viewer: string, id: string) {
    const view = viewFor(this.state, viewer);
    assert.doesNotMatch(JSON.stringify(view), /"plays"/);
    assert.equal(view.others.find((each) => each.id === id)?.decided, true);
  },
);
When('ほかの2人も選び終える', function (this: StakeWorld) {
  for (const id of ['はる', 'なつ']) {
    this.state = choose(this.state, id, '就職', unlucky);
  }
});
Then(
  '{string} にも、{string} が {string} を使ったことが見える',
  function (this: StakeWorld, viewer: string, id: string, card: string) {
    assert.deepEqual(resultOf(viewFor(this.state, viewer), id).plays, [
      { by: id, card: cardOf(card), worked: true },
    ]);
  },
);
Then('{string} は失敗していない', function (this: StakeWorld, id: string) {
  const { failed, wheel } = resultOf(this.state, id);
  assert.equal(failed, undefined);
  assert.ok(wheel?.slices.every(({ kind }) => kind !== 'fail'));
});

Given(
  '{string} が {string} を持って、{string} の番を見ている',
  function (this: StakeWorld, id: string, card: string, owner: string) {
    this.state = holding(reach(15), id, cardOf(card));
    while (viewFor(this.state, id).turn?.sibling !== owner) {
      const turn = viewFor(this.state, id).turn?.sibling ?? '';
      this.state = finishEvent(
        skipReads(choose(this.state, turn, '就職', lucky), lucky),
        lucky,
      );
    }
    this.card = cardOf(card);
  },
);
Then(
  '{string} に見える {string} の枚数は {int} のままである',
  function (this: StakeWorld, viewer: string, id: string, count: number) {
    const { others } = viewFor(this.state, viewer);
    assert.equal(others.find((each) => each.id === id)?.cards, count);
  },
);
Given(
  '{string} の仕事は、もう上がらないところまで来ている',
  function (this: StakeWorld, id: string) {
    this.state = withPillars(this.state, id, { work: 10 });
  },
);
const useAndWatch = (
  world: StakeWorld,
  id: string,
  owner: string,
  effort: Effort,
) => {
  world.before = world.state;
  const context = effort === 'all' ? unlucky : lucky;
  const play = { card: world.card, to: owner };
  let state = read(world.state, id, null, context, play);
  assert.equal(viewFor(state, id).me.hand.length, 0);
  state = choose(state, owner, WORK, context, { effort });
  world.state = skipReads(state, context);
};
When(
  '{string} が使い、{string} の仕事が {int} 上がる結果になる',
  function (this: StakeWorld, id: string, owner: string, amount: number) {
    assert.equal(amount, 3);
    useAndWatch(this, id, owner, 'steady');
  },
);
When(
  '{string} が使い、{string} が全力で失敗する',
  function (this: StakeWorld, id: string, owner: string) {
    useAndWatch(this, id, owner, 'all');
  },
);
Then(
  '{string} の仕事は {int}、{string} の仕事は {int}、{string} のきょうだい仲は {int} 動く',
  function (
    this: StakeWorld,
    owner: string,
    ownerWork: number,
    id: string,
    work: number,
    same: string,
    siblings: number,
  ) {
    assert.deepEqual(
      [
        moved(this, owner, 'work'),
        moved(this, id, 'work'),
        moved(this, same, 'siblings'),
      ],
      [ownerWork, work, siblings],
    );
  },
);
Then(
  '{string} の仕事も {int} 下がる',
  function (this: StakeWorld, id: string, amount: number) {
    assert.equal(moved(this, id, 'work'), -amount);
  },
);
Then(
  '{string} には、どの柱が動いたかは見えない',
  function (this: StakeWorld, viewer: string) {
    const [play] = resultOf(viewFor(this.state, viewer), 'あき').plays ?? [];
    assert.deepEqual(play, { by: 'はる', card: 'share', worked: false });
    const [own] = resultOf(viewFor(this.state, 'はる'), 'あき').plays ?? [];
    assert.equal(own?.pillar, 'work');
  },
);
Then(
  '{string} のとっておきが {int} 枚増える',
  function (this: StakeWorld, id: string, count: number) {
    const cards = (state: MatchState) => find(state, id).hand.length;
    // 2枚持っていれば、それ以上は増えない。
    assert.equal(
      cards(this.state),
      Math.min(HAND.max, cards(this.before) + count),
    );
  },
);

// ---- 読み合い ----

Given(
  '{string} の番で、{string} は当たり、{string} は外れを読んだ',
  function (this: StakeWorld, owner: string, hit: string, miss: string) {
    this.state = reach(15);
    while (viewFor(this.state, hit).turn?.sibling !== owner) {
      const turn = viewFor(this.state, hit).turn?.sibling ?? '';
      this.state = finishEvent(
        skipReads(choose(this.state, turn, '就職', lucky), lucky),
        lucky,
      );
    }
    this.before = this.state;
    this.state = read(this.state, hit, 'はい', lucky);
    this.state = read(this.state, miss, WORK, lucky);
    assert.doesNotMatch(JSON.stringify(viewFor(this.state, owner)), /"reads"/);
  },
);
When('番の {string} が道を決める', function (this: StakeWorld, owner: string) {
  this.state = choose(this.state, owner, 'はい', lucky);
});
Then(
  '{string} のきょうだい仲だけが {int} 上がる',
  function (this: StakeWorld, id: string, amount: number) {
    for (const { id: each } of this.state.siblings) {
      assert.equal(moved(this, each, 'siblings'), each === id ? amount : 0);
    }
  },
);
Then('だれの読みが当たったかが、全員に見える', function (this: StakeWorld) {
  for (const { id } of this.state.siblings) {
    assert.deepEqual(resultOf(viewFor(this.state, id), 'あき').read, {
      hits: ['はる'],
      misses: ['なつ'],
    });
  }
});

Given(
  '{string} はおまかせになっている',
  function (this: StakeWorld, id: string) {
    this.state = holding(reach(15), id, 'yell');
  },
);
Then(
  '{string} は {string} の番を読まず、とっておきも使わない',
  function (this: StakeWorld, id: string, owner: string) {
    const view = {
      ...viewFor(this.state, id),
      task: { kind: 'read' as const, sibling: owner, sceneId: '15の番0' },
    };
    assert.deepEqual(
      entrust(view, catalog, () => 0.5),
      {
        kind: 'read',
        choiceId: null,
      },
    );
  },
);

// ---- 追い風 ----

Given('「短め」の対戦を最後まで進めた', function (this: StakeWorld) {
  const players = (['caring', 'competitive', 'dreamer'] as const).map((id) =>
    thinker(personalityOf(id)),
  );
  const states = playMatch(players, 3);
  assert.equal(lastOf(states).phase.kind, 'finished');
  this.trends = MILESTONES.map(
    (_, i) =>
      states.find(
        ({ milestoneIndex, phase }) =>
          milestoneIndex === i && phase.kind !== 'choosingGoals',
      )?.trend ?? null,
  );
});
Then(
  '5 歳には追い風がなく、10 歳からは毎回、前と違う柱に吹いている',
  function (this: StakeWorld) {
    const [first, ...rest] = this.trends;
    assert.equal(first, null);
    rest.forEach((trend, i) => {
      assert.ok(trend);
      assert.notEqual(trend, this.trends[i]);
    });
  },
);
Given('仕事に追い風が吹いている', function (this: StakeWorld) {
  this.state = { ...reach(18), trend: 'work' };
});
When(
  '{string} の仕事が {int} 動く結果になる',
  function (this: StakeWorld, id: string, amount: number) {
    assert.equal(id, 'あき');
    decideAll(this, amount > 0 ? '少し' : '失う', 'steady');
  },
);
