import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { decide } from '../../src/domain/computer/computer.ts';
import { PERSONALITIES } from '../../src/domain/computer/personality.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { act } from '../../src/domain/match/action.ts';
import { type Turned, turn } from '../../src/domain/match/gamble.ts';
import {
  askForHelp,
  choose,
  decideCheer,
  decideGamble,
  settleShowdown,
  startMatch,
} from '../../src/domain/match/match.ts';
import type {
  MatchContext,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  acceptAll,
  advanceTo,
  begin,
  catalogOf,
  choice,
  contextOf,
  familyScene,
  find,
  fullScenes,
  plainScene,
  troubleChoice,
  withPillars,
} from '../../tests/match-fixture.ts';

interface GambleWorld extends World {
  context: MatchContext;
  state: MatchState;
  before: MatchState;
  betters: number;
}

const job = choice('就職', {
  aftermaths: [{ tone: 'good', text: '採用された', pillars: { work: 1 } }],
});
const catalog = catalogOf([
  familyScene(18, [job, troubleChoice()]),
  ...fullScenes.filter(({ milestone }) => milestone !== 22),
  ...['会社', '工場', '店'].map((id) =>
    plainScene(id, 22, { choices: [choice('はい'), troubleChoice()] }),
  ),
]);
const contextFor = (turned: Turned) =>
  contextOf(catalog, () => (turned === 'better' ? 0 : 0.99));
const lucky = contextFor('better');
const TURNS: Readonly<Record<string, Turned>> = {
  好転: 'better',
  悪化: 'worse',
};

/** 指定した人の結果が出て、賭けるかを聞かれるところまで進める。 */
const reachResult = (
  world: GambleWorld,
  name: string,
  age: Milestone,
  pick?: string,
) => {
  let state = advanceTo(world.state ?? begin(3, lucky), age, lucky);
  while (viewFor(state, name).gambler !== name) {
    const { phase } = state;
    if (phase.kind === 'gambling') {
      state = decideGamble(state, phase.chances[0].sibling, false, lucky);
      continue;
    }
    assert.ok(phase.kind === 'choosing');
    const id =
      Object.keys(phase.scenes).find((key) => !(key in phase.choices)) ?? '';
    const plain = age === 18 ? '就職' : 'はい';
    state = choose(state, id, id === name && pick ? pick : plain, lucky);
  }
  world.state = state;
};

const bet = (world: GambleWorld, name: string, turned: Turned) => {
  const context = contextFor(turned);
  world.before = world.state;
  world.state = decideGamble(world.state, name, true, context);
  for (const { id } of world.state.siblings) {
    if (id !== name) {
      world.state = decideCheer(world.state, id, false, context);
    }
  }
};

Given(
  /^"([^"]*)" は (\d+) 歳の(家族の場面|自分の番) で、道を選び終えた$/,
  function (this: GambleWorld, name: string, age: string, scene: string) {
    assert.equal(scene, Number(age) === 18 ? '家族の場面' : '自分の番');
    reachResult(this, name, Number(age) as Milestone);
  },
);
When(
  '{string} が自分の結果を読み終える',
  function (this: GambleWorld, name: string) {
    assert.equal(this.state.records.at(-1)?.type, 'chose');
    assert.equal(viewFor(this.state, name).gambler, name);
  },
);
Then(
  '{string} は「受け入れる」か「賭ける」かを選べる',
  function (this: GambleWorld, name: string) {
    assert.equal(viewFor(this.state, name).task.kind, 'gamble');
    for (const gambles of [true, false]) {
      assert.doesNotThrow(() => decideGamble(this.state, name, gambles, lucky));
    }
  },
);

Given(
  '{string} は 22 歳の結果に賭けて、悪化した',
  function (this: GambleWorld, name: string) {
    reachResult(this, name, 22);
    bet(this, name, 'worse');
  },
);
When(
  '{string} が悪化した結果を読み終える',
  function (this: GambleWorld, name: string) {
    const last = this.state.records.at(-1);
    assert.ok(last?.type === 'gambled' && last.turned === 'worse');
    assert.equal(last.sibling, name);
  },
);
const assertNotAsked = (world: GambleWorld, name: string) => {
  assert.throws(() => decideGamble(world.state, name, true, lucky), {
    name: 'RuleViolation',
  });
  assert.equal(world.state.phase.kind, 'choosing');
};
Then('もう一度賭けることはできず、次へ進む', function (this: GambleWorld) {
  assertNotAsked(this, 'あき');
});

Given(
  '{string} は 5 歳、15 歳、18 歳で賭けた',
  function (this: GambleWorld, name: string) {
    for (const age of [5, 15, 18] as const) {
      reachResult(this, name, age);
      bet(this, name, 'better');
      this.state = acceptAll(this.state, lucky);
    }
    assert.equal(find(this.state, name).gamblesLeft, 0);
  },
);
When(
  '{string} が 22 歳の結果を読み終える',
  function (this: GambleWorld, name: string) {
    this.state = advanceTo(this.state, 22, lucky);
    while (
      !this.state.records.some(
        (record) => record.milestone === 22 && record.sibling === name,
      )
    ) {
      const { phase } = this.state;
      assert.ok(phase.kind === 'choosing');
      const [id = ''] = Object.keys(phase.scenes);
      this.state = choose(this.state, id, 'はい', lucky);
      if (id !== name) this.state = decideGamble(this.state, id, false, lucky);
    }
  },
);
Then('賭けるかどうかは聞かれず、次へ進む', function (this: GambleWorld) {
  assertNotAsked(this, 'あき');
});

Given('{string} は 1 回賭けた', function (this: GambleWorld, name: string) {
  reachResult(this, name, 22);
  bet(this, name, 'better');
});
When('次の場面が届く', function (this: GambleWorld) {
  assert.equal(this.state.phase.kind, 'choosing');
});
Then(
  '{string} に、残り {int} 回であることが見える',
  function (this: GambleWorld, name: string, left: number) {
    assert.equal(viewFor(this.state, name).me.gamblesLeft, left);
  },
);

Given(
  '{string} は就職の結果で、仕事の柱が {int} になった',
  function (this: GambleWorld, name: string, level: number) {
    reachResult(this, name, 18);
    this.state = withPillars(this.state, name, { work: level });
  },
);
When(
  /^"([^"]*)" が賭けて、(好転|悪化)する$/,
  function (this: GambleWorld, name: string, turned: string) {
    bet(this, name, TURNS[turned] ?? 'worse');
  },
);
Then(
  '{string} の仕事の柱の段階は {int} になる',
  function (this: GambleWorld, name: string, level: number) {
    assert.equal(find(this.state, name).pillars.work, level);
  },
);

const bettersIn = (skill: number, cheers: number) => {
  const random = seededRandom(17);
  return Array.from({ length: 1000 }, () =>
    turn(skill, cheers, random()),
  ).filter((turned) => turned === 'better').length;
};
Given(
  '{string} の道に役立つ得意は {int} で、応援する人は {int} 人いる',
  function (this: GambleWorld, _name: string, skill: number, cheers: number) {
    this.betters = bettersIn(skill, cheers);
  },
);
When('同じ条件で 1000 回賭ける', function (this: GambleWorld) {
  assert.ok(this.betters <= 1000);
});
Then(
  '得意も応援もないときより、好転した回数が多い',
  function (this: GambleWorld) {
    assert.ok(this.betters > bettersIn(0, 0));
  },
);
Then('悪化したことも 1 回以上ある', function (this: GambleWorld) {
  assert.ok(this.betters < 1000);
});

Given(
  '{string} が賭けて、{string} が応援した',
  function (this: GambleWorld, name: string, cheerer: string) {
    reachResult(this, name, 18);
    this.state = decideGamble(this.state, name, true, lucky);
    this.state = decideCheer(this.state, cheerer, true, lucky);
    this.before = this.state;
  },
);
When('{string} の賭けの結果が出る', function (this: GambleWorld, name: string) {
  assert.equal(viewFor(this.before, name).gambler, name);
});
Then(
  '好転しても悪化しても、{string} の暮らしの柱は変わらない',
  function (this: GambleWorld, cheerer: string) {
    for (const turned of ['better', 'worse'] as const) {
      const after = decideCheer(this.before, 'なつ', false, contextFor(turned));
      assert.deepEqual(
        find(after, cheerer).pillars,
        find(this.before, cheerer).pillars,
      );
      const last = after.records.at(-1);
      assert.ok(last?.type === 'gambled' && last.turned === turned);
    }
  },
);

When(
  '{string} に、賭けるかどうかが聞かれる',
  function (this: GambleWorld, name: string) {
    reachResult(this, name, 18);
  },
);
Then('好転の見込みが言葉で見える', function (this: GambleWorld) {
  const { task } = viewFor(this.state, 'あき');
  assert.ok(task.kind === 'gamble');
  assert.equal(task.outlook, 'faint');
});
Then('確率の数字は見えない', function (this: GambleWorld) {
  assert.doesNotMatch(
    JSON.stringify(viewFor(this.state, 'あき').task),
    /[0-9]/,
  );
});

Given(
  '{string} の店が苦しくなった',
  function (this: GambleWorld, name: string) {
    reachResult(this, name, 22, '困る');
  },
);
Then(
  '{string} は困っておらず、助けを頼む場面は来ない',
  function (this: GambleWorld, name: string) {
    const last = this.state.records.at(-1);
    assert.ok(last?.type === 'gambled' && last.settled);
    assert.notEqual(viewFor(this.state, name).task.kind, 'askForHelp');
  },
);
Then(
  '{string} の困りごとは 1 つのままで、だれかに助けを頼める',
  function (this: GambleWorld, name: string) {
    const { phase } = this.state;
    assert.ok(phase.kind === 'askingHelp');
    assert.deepEqual(Object.keys(phase.troubles), [name]);
    assert.doesNotThrow(() => askForHelp(this.state, name, 'あき', lucky));
  },
);

const bold = PERSONALITIES.filter(({ id }) => id === 'competitive');
Given(
  'コンピューターの {string} は、思い切りのよい性格である',
  function (this: GambleWorld, name: string) {
    assert.ok(bold.every(({ gamble }) => gamble > 0.5));
    this.context = { catalog: lifeCatalog, random: seededRandom(3) };
    const siblings = [name, 'なつ'].map((id) => ({ id, name: id }));
    this.state = startMatch({ lifeLength: 'short', siblings }, this.context);
  },
);
When('{string} が一生を終える', function (this: GambleWorld, name: string) {
  assert.ok(find(this.state, name));
  const [personality] = bold;
  assert.ok(personality);
  const { context } = this;
  while (this.state.phase.kind !== 'finished') {
    if (this.state.phase.kind === 'showdown') {
      const { contenders } = this.state.phase;
      this.state = settleShowdown(this.state, contenders, context);
    }
    for (const { id } of this.state.siblings) {
      const view = viewFor(this.state, id);
      const action = decide(view, lifeCatalog, personality, context.random);
      if (action) this.state = act(this.state, id, action, context);
    }
  }
});
Then(
  '{string} は 1 回以上、3 回以下賭けている',
  function (this: GambleWorld, name: string) {
    const times = this.state.records.filter(
      ({ type, sibling }) => type === 'gambled' && sibling === name,
    ).length;
    assert.ok(times >= 1 && times <= 3, String(times));
  },
);
