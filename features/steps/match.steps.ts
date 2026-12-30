import assert from 'node:assert/strict';
import { Before, Given, Then, When, World } from '@cucumber/cucumber';
import type { LifeLength } from '../../src/domain/life-catalog/types.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  chooseGoal,
  reconsider,
  settleShowdown,
  startMatch,
} from '../../src/domain/match/match.ts';
import type {
  Answer,
  MatchContext,
  MatchState,
  Reconsideration,
} from '../../src/domain/match/match-state.ts';
import { type MatchView, viewFor } from '../../src/domain/match/view.ts';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  advanceTo,
  ageOf,
  begin,
  catalogOf,
  choice,
  chooseAll,
  contextOf,
  familyScene,
  find,
  finishEvent,
  fullScenes,
  troubleChoice,
  withPillars,
} from '../../tests/match-fixture.ts';

interface MatchWorld extends World {
  startDuplicate: () => MatchState;
  context: MatchContext;
  state: MatchState;
  /** 比べるための、少し前の状態。 */
  before: MatchState;
  /** まだ全員分そろっていない選択。 */
  picks: Record<string, string>;
  count: number;
  length: LifeLength;
  carried: number;
  delivered: number;
  options: readonly string[];
  view: MatchView;
  gap: number;
}

const catalog = catalogOf(
  [
    familyScene(5, [choice('はい'), choice('いいえ'), choice('就職')]),
    familyScene(18),
    familyScene(22),
    familyScene(30),
    familyScene(45, [choice('就職'), troubleChoice()]),
    familyScene(65, [choice('就職'), troubleChoice()]),
    ...fullScenes,
  ],
  { 18: 1, 22: 1 },
);

Before(function (this: MatchWorld) {
  this.context = contextOf(catalog);
  this.picks = {};
});

const PATHS: Readonly<Record<string, string>> = {
  進学: '進学した',
  働く: '働いた',
};

const other = (state: MatchState, ...names: string[]) =>
  state.siblings.map(({ id }) => id).filter((id) => !names.includes(id));

const assertNames = (world: MatchWorld, ...names: string[]) =>
  assert.deepEqual(other(world.state), names);

const pillar = (state: MatchState, name: string) => find(state, name).pillars;

const gratitudeOf = (state: MatchState, receiver: string, giver: string) =>
  state.gratitudes.filter(
    (gratitude) => gratitude.receiver === receiver && gratitude.giver === giver,
  );

const compare = (world: MatchWorld, answers: Record<string, Reconsideration>) =>
  Object.entries(answers).forEach(([name, answer]) => {
    world.state = finishEvent(
      reconsider(world.state, name, answer, world.context),
      world.context,
    );
  });

const everyoneChooses = (world: MatchWorld, picks: Record<string, string>) => {
  world.before = finishEvent(world.state, world.context);
  world.state = chooseAll(world.before, picks, world.context);
};

const usedSupport = (world: MatchWorld) =>
  world.state.siblings.filter(({ memories }) => memories.includes('進学した'))
    .length;

// ---- 002 対戦と節目 ----

Given('部屋に {int} 人いる', function (this: MatchWorld, count: number) {
  this.count = count;
});

When('対戦が始まる', function (this: MatchWorld) {
  this.state = begin(this.count, this.context);
});

Then(
  '{int} 人のきょうだいが同じ家族に生まれる',
  function (this: MatchWorld, count: number) {
    assert.equal(this.state.siblings.length, count);
    assert.equal(this.state.familyId, 'パン屋');
  },
);

Then('全員の得意と暮らしの柱は同じである', function (this: MatchWorld) {
  const [first, ...rest] = this.state.siblings;
  for (const sibling of rest) {
    assert.deepEqual(sibling.skills, first?.skills);
    assert.deepEqual(sibling.pillars, first?.pillars);
  }
});

Given(
  '{string} に目標の候補が 3 つ配られている',
  function (this: MatchWorld, name: string) {
    this.state = begin(3, this.context);
    assert.equal(find(this.state, name).goalCandidates.length, 3);
  },
);

When(
  '{string} が「自分の店を持つ」を選ぶ',
  function (this: MatchWorld, name: string) {
    this.state = chooseGoal(this.state, name, '自分の店を持つ', this.context);
  },
);

Then(
  '{string} には自分の目標が見える',
  function (this: MatchWorld, name: string) {
    assert.equal(viewFor(this.state, name).me.goalId, '自分の店を持つ');
  },
);

Then(
  '{string} には {string} の目標が見えない',
  function (this: MatchWorld, viewer: string, owner: string) {
    const seen = viewFor(this.state, viewer).others.find(
      ({ id }) => id === owner,
    );
    assert.ok(seen);
    assert.equal(seen.goalId, undefined);
  },
);

Given(
  '{string}、{string}、{string} が 15 歳の節目を終えた',
  function (this: MatchWorld, a: string, b: string, c: string) {
    this.state = advanceTo(begin(3, this.context), 15, this.context);
    assertNames(this, a, b, c);
  },
);

When('次の節目に進む', function (this: MatchWorld) {
  everyoneChooses(this, {});
});

Then('3 人とも 18 歳になり、それぞれに場面が届く', function (this: MatchWorld) {
  for (const { id } of this.state.siblings) {
    const view = viewFor(this.state, id);
    assert.equal(view.age, 18);
    assert.equal(view.task.kind, 'chooseScene');
  }
});

Given(
  '{string} と {string} と {string} に場面が届いている',
  function (this: MatchWorld, a: string, b: string, c: string) {
    this.state = advanceTo(begin(3, this.context), 5, this.context);
    assertNames(this, a, b, c);
  },
);

const chooseEach = (world: MatchWorld, ...names: string[]) => {
  for (const name of names) {
    world.state = choose(world.state, name, 'はい', world.context);
  }
};

When(
  '{string} と {string} が選び終える',
  function (this: MatchWorld, a: string, b: string) {
    chooseEach(this, a, b);
  },
);

Then(
  '{string} には、2人が選び終えたことだけが見える',
  function (this: MatchWorld, name: string) {
    const view = viewFor(this.state, name);
    assert.deepEqual(
      view.others.map(({ decided }) => decided),
      [true, true],
    );
    assert.ok(view.records.every(({ type }) => type === 'landed'));
    assert.ok(!JSON.stringify(view).includes('はい'));
  },
);

When('{string} が選び終える', function (this: MatchWorld, name: string) {
  chooseEach(this, name);
});

const assertRevealed = (world: MatchWorld) => {
  for (const { id } of world.state.siblings) {
    const { records } = viewFor(world.state, id);
    assert.deepEqual(
      records.flatMap((r) =>
        r.type === 'chose' ? [[r.sibling, r.choiceId]] : [],
      ),
      world.state.siblings.map((sibling) => [sibling.id, 'はい']),
    );
  }
};

Then('3 人の選択が同時に公開される', function (this: MatchWorld) {
  assertRevealed(this);
});

Then('すぐに 3 人の選択が公開される', function (this: MatchWorld) {
  assertRevealed(this);
});

Given(
  '{string} は選び終えていて、{string} はまだ選んでいない',
  function (this: MatchWorld, decided: string, waiting: string) {
    this.state = advanceTo(begin(3, this.context), 5, this.context);
    chooseEach(this, decided);
    assert.equal(viewFor(this.state, waiting).me.decided, false);
  },
);

When('{string} が別の選択肢を選ぶ', function (this: MatchWorld, name: string) {
  this.before = this.state;
  assert.throws(() => choose(this.state, name, 'いいえ', this.context), {
    name: 'RuleViolation',
  });
});

Then('選択は受け付けられない', function (this: MatchWorld) {
  assert.deepEqual(this.state, this.before);
});

const LENGTHS: Readonly<Record<string, LifeLength>> = {
  短め: 'short',
  ふつう: 'normal',
  じっくり: 'long',
};

Given(
  '人生の長さは {string} である',
  function (this: MatchWorld, name: string) {
    this.length = LENGTHS[name] ?? assert.fail(name);
  },
);

When('1つの節目を終える', function (this: MatchWorld) {
  this.state = advanceTo(begin(3, this.context, this.length), 5, this.context);
  this.delivered = 0;
  while (ageOf(this.state) === 5) {
    everyoneChooses(this, {});
    this.delivered += 1;
  }
});

Then(
  '{string} に届いた場面は {int} つである',
  function (this: MatchWorld, name: string, count: number) {
    const scenes = this.state.records.filter(
      ({ sibling, type }) => sibling === name && type === 'chose',
    );
    assert.equal(scenes.length, count);
    assert.equal(this.delivered, count);
  },
);

Given('全員が 65 歳の最後の場面を選び終えた', function (this: MatchWorld) {
  this.state = advanceTo(begin(3, this.context), 65, this.context);
  this.picks = {};
});

When('節目が終わる', function (this: MatchWorld) {
  everyoneChooses(this, this.picks);
});

Then('結果発表に進む', function (this: MatchWorld) {
  assert.equal(this.state.phase.kind, 'finished');
});

Given(
  '{string} だけがまだ選んでいない',
  function (this: MatchWorld, name: string) {
    this.state = advanceTo(begin(3, this.context), 5, this.context);
    chooseEach(this, ...other(this.state, name));
  },
);

When(
  '時間が 1 分残っているうちに、{string} が選び終える',
  function (this: MatchWorld, name: string) {
    chooseEach(this, name);
  },
);

// ---- 003 家の力 ----

Given(
  '{string}、{string}、{string} は 18 歳である',
  function (this: MatchWorld, a: string, b: string, c: string) {
    this.state = advanceTo(begin(3, this.context), 18, this.context);
    assertNames(this, a, b, c);
    this.before = this.state;
  },
);

const setSupport = function (this: MatchWorld, support: number) {
  this.state = { ...this.state, support };
};
Given('家の貯金で進学できるのは {int} 人分である', setSupport);
Given('前の節目から持ち越して、家の貯金は {int} 人分になっている', setSupport);
Given('家の貯金は {int} 人分になっている', setSupport);

When('進学の場面が届く', function (this: MatchWorld) {
  assert.equal(viewFor(this.state, 'あき').task.kind, 'chooseScene');
});

Then(
  '全員に、貯金が {int} 人分であることが見える',
  function (this: MatchWorld, support: number) {
    for (const { id } of this.state.siblings) {
      assert.equal(viewFor(this.state, id).support, support);
    }
  },
);

const claim = (world: MatchWorld, ...names: string[]) =>
  everyoneChooses(world, {
    ...world.picks,
    ...Object.fromEntries(names.map((name) => [name, '進学'])),
  });

When('{string} だけが進学を望む', function (this: MatchWorld, name: string) {
  claim(this, name);
});

When(
  '{string} と {string} が進学を望む',
  function (this: MatchWorld, a: string, b: string) {
    claim(this, a, b);
  },
);

Given(
  '{string} と {string} が進学を望んでいる',
  function (this: MatchWorld, a: string, b: string) {
    claim(this, a, b);
  },
);

Given(
  '{string}、{string}、{string} が進学を望んでいる',
  function (this: MatchWorld, a: string, b: string, c: string) {
    claim(this, a, b, c);
  },
);

Given(
  '{string} と {string} が進学を望み、2人とも「勝負する」を選んだ',
  function (this: MatchWorld, a: string, b: string) {
    claim(this, a, b);
    compare(this, { [a]: 'compete', [b]: 'compete' });
  },
);

Given(
  '{string} が最初にゆずり、{string} と {string} が「勝負する」を選んだ',
  function (this: MatchWorld, giver: string, a: string, b: string) {
    this.picks = { [giver]: 'ゆずる' };
    claim(this, a, b);
    compare(this, { [a]: 'compete', [b]: 'compete' });
  },
);

When(
  '{string} と {string} が進学を望み、{string} が就職を選ぶ',
  function (this: MatchWorld, a: string, b: string, c: string) {
    this.picks = { [c]: '就職' };
    claim(this, a, b);
  },
);

When(
  '{string} が進学を望み、{string} が就職を選ぶ',
  function (this: MatchWorld, a: string, b: string) {
    this.picks = { [b]: '就職' };
    claim(this, a);
  },
);

When('だれも進学を望まない', function (this: MatchWorld) {
  everyoneChooses(this, {});
});

When(
  '決着で {string} が 1 位、{string} が 2 位になる',
  function (this: MatchWorld, first: string, second: string) {
    this.state = finishEvent(
      settleShowdown(this.state, [first, second], this.context),
      this.context,
    );
  },
);

When(
  '決着で {string} が 1 位になる',
  function (this: MatchWorld, first: string) {
    const { phase } = this.state;
    assert.ok(phase.kind === 'showdown');
    const rest = phase.contenders.filter((id) => id !== first);
    this.state = finishEvent(
      settleShowdown(this.state, [first, ...rest], this.context),
      this.context,
    );
  },
);

When(
  '{string} が「ゆずる」を、{string} が「勝負する」を選ぶ',
  function (this: MatchWorld, giver: string, rival: string) {
    compare(this, { [giver]: 'yield', [rival]: 'compete' });
  },
);

When(
  '{string} と {string} が「ゆずる」を、{string} が「勝負する」を選ぶ',
  function (this: MatchWorld, a: string, b: string, rival: string) {
    compare(this, { [a]: 'yield', [b]: 'yield', [rival]: 'compete' });
  },
);

When('2人とも「ゆずる」を選ぶ', function (this: MatchWorld) {
  const { phase } = this.state;
  assert.ok(phase.kind === 'reconsidering');
  compare(
    this,
    Object.fromEntries(phase.claimants.map((id) => [id, 'yield' as const])),
  );
});

When(
  '考え直して、勝負する人が {int} 人になる',
  function (this: MatchWorld, rivals: number) {
    const { phase } = this.state;
    assert.ok(phase.kind === 'reconsidering');
    compare(
      this,
      Object.fromEntries(
        phase.claimants.map((id, i) => [id, i < rivals ? 'compete' : 'yield']),
      ),
    );
  },
);

Then(/^決着は 行われる$/, function (this: MatchWorld) {
  const { phase } = this.state;
  assert.ok(phase.kind === 'showdown');
  this.state = finishEvent(
    settleShowdown(this.state, phase.contenders, this.context),
    this.context,
  );
});

Then(/^決着は 行われない$/, function (this: MatchWorld) {
  assert.equal(ageOf(this.state), 22);
});

Then(
  '貯金を使って進学する人は {int} 人である',
  function (this: MatchWorld, count: number) {
    assert.equal(usedSupport(this), count);
  },
);

const assertUsed = (world: MatchWorld, ...names: string[]) => {
  for (const name of names) {
    assert.deepEqual(find(world.state, name).memories, [PATHS.進学]);
  }
  assert.equal(usedSupport(world), names.length);
};

Then(
  '{string} は貯金を使って進学する',
  function (this: MatchWorld, name: string) {
    assertUsed(this, name);
  },
);

Then(
  '{string} は決着なしで、貯金を使って進学する',
  function (this: MatchWorld, name: string) {
    assertUsed(this, name);
  },
);

Then(
  '{string} と {string} は貯金を使って進学する',
  function (this: MatchWorld, a: string, b: string) {
    assertUsed(this, a, b);
  },
);

Then(
  '{string} には、貯金を使わない別の道が開く',
  function (this: MatchWorld, name: string) {
    assert.deepEqual(find(this.state, name).memories, [PATHS.働く]);
  },
);

Then(
  '「勝負する」と「ゆずる」は、だれにも届かない',
  function (this: MatchWorld) {
    assert.equal(ageOf(this.state), 22);
  },
);

Then(
  '{string} と {string} だけに「勝負する」と「ゆずる」が届く',
  function (this: MatchWorld, a: string, b: string) {
    const asked = this.state.siblings
      .map(({ id }) => id)
      .filter((id) => viewFor(this.state, id).task.kind === 'reconsider');
    assert.deepEqual(asked, [a, b]);
  },
);

Then(
  '2人が選び終えるまで、お互いの答えは見えない',
  function (this: MatchWorld) {
    const { phase } = this.state;
    assert.ok(phase.kind === 'reconsidering');
    const [first = '', second = ''] = phase.claimants;
    compare(this, { [first]: 'yield' });
    assert.ok(!JSON.stringify(viewFor(this.state, second)).includes('yield'));
  },
);

Then(
  '{string} に {string} への恩ができる',
  function (this: MatchWorld, receiver: string, giver: string) {
    assert.equal(gratitudeOf(this.state, receiver, giver).length, 1);
  },
);

Then(
  '{string} に {string} への恩はできない',
  function (this: MatchWorld, receiver: string, giver: string) {
    assert.deepEqual(gratitudeOf(this.state, receiver, giver), []);
  },
);

Then('新しい恩はできない', function (this: MatchWorld) {
  assert.deepEqual(this.state.gratitudes, []);
});

const assertCarried = function (this: MatchWorld, support: number) {
  // 22歳の節目で1人分が増えるので、持ち越した分との合計になる。
  assert.equal(ageOf(this.state), 22);
  assert.equal(this.state.support, support + 1);
};
Then('貯金の {int} 人分は、次に家の力を使う場面に持ち越される', assertCarried);

const assertCloser = (world: MatchWorld, ...names: string[]) => {
  for (const name of names) {
    assert.ok(
      pillar(world.state, name).siblings > pillar(world.before, name).siblings,
    );
  }
};

Then(
  '{string} と {string} のきょうだい仲が深まる',
  function (this: MatchWorld, a: string, b: string) {
    assertCloser(this, a, b);
  },
);

Given(
  'だれも進学を望まず、貯金の 1 人分が持ち越された',
  function (this: MatchWorld) {
    assert.equal(this.state.support, 1);
  },
);

When('次に、1 人分の家の力を使う場面が届く', function (this: MatchWorld) {
  everyoneChooses(this, {});
  assert.equal(ageOf(this.state), 22);
});

Then(
  '全員に、家の力が {int} 人分であることが見える',
  function (this: MatchWorld, support: number) {
    for (const { id } of this.state.siblings) {
      assert.equal(viewFor(this.state, id).support, support);
    }
  },
);

// ---- 005 恩返し ----

Given(
  '{string} には、18 歳で貯金をゆずってくれた {string} への恩がある',
  function (this: MatchWorld, receiver: string, giver: string) {
    this.state = advanceTo(begin(3, this.context), 18, this.context);
    everyoneChooses(this, { [receiver]: '進学', [giver]: 'ゆずる' });
    assert.equal(gratitudeOf(this.state, receiver, giver).length, 1);
  },
);

/** 45歳で困った人が頼む直前まで進める。 */
const troubled = (world: MatchWorld, ...names: string[]) => {
  if (ageOf(world.state) !== 45) {
    world.state = advanceTo(world.state, 45, world.context);
  }
  everyoneChooses(world, Object.fromEntries(names.map((n) => [n, '困る'])));
};

const ask = (world: MatchWorld, from: string, to: string | null) => {
  world.before = world.state;
  world.state = askForHelp(world.state, from, to, world.context);
};

const reply = (world: MatchWorld, name: string, from: string, to: Answer) => {
  world.state = answerRequest(world.state, name, from, to, world.context);
};

Given(
  '45 歳で {string} の店が苦しくなり、{string} に助けを頼んだ',
  function (this: MatchWorld, from: string, to: string) {
    this.state = advanceTo(this.state, 45, this.context);
    this.carried = pillar(this.state, from).work;
    troubled(this, from);
    ask(this, from, to);
  },
);

When('{string} が「助ける」を選ぶ', function (this: MatchWorld, name: string) {
  reply(this, name, 'なつ', 'help');
});

When('{string} が「断る」を選ぶ', function (this: MatchWorld, name: string) {
  reply(this, name, 'なつ', 'refuse');
});

const slack = (state: MatchState, name: string) =>
  pillar(state, name).money + pillar(state, name).freeTime;

Then(
  '{string} のお金か自分の時間が減る',
  function (this: MatchWorld, name: string) {
    assert.equal(slack(this.state, name), slack(this.before, name) - 1);
  },
);

Then(
  '{string} のお金と自分の時間は変わらない',
  function (this: MatchWorld, name: string) {
    assert.equal(slack(this.state, name), slack(this.before, name));
  },
);

const assertRecovered = (world: MatchWorld, name: string, amount: number) =>
  assert.equal(
    pillar(world.state, name).work,
    pillar(world.before, name).work + amount,
  );

Then('{string} の店は立ち直る', function (this: MatchWorld, name: string) {
  assertRecovered(this, name, 2);
});

const lostCloseness = (world: MatchWorld, name: string) =>
  pillar(world.before, name).siblings - pillar(world.state, name).siblings;

Then(
  '{string} と {string} のきょうだい仲が悪くなる',
  function (this: MatchWorld, a: string, b: string) {
    assert.ok(lostCloseness(this, a) > 0);
    assert.ok(lostCloseness(this, b) > 0);
  },
);

const assertOutsider = (world: MatchWorld, name: string) => {
  assertRecovered(world, name, 1);
  assert.ok(
    world.state.records.some(
      (record) =>
        record.type === 'recovered' &&
        record.sibling === name &&
        record.by === 'outsider',
    ),
  );
};

Then(
  '{string} には、きょうだい以外からの助けが届く',
  function (this: MatchWorld, name: string) {
    assertOutsider(this, name);
  },
);

Then(
  '{string} に、きょうだい以外からの小さな助けが届く',
  function (this: MatchWorld, name: string) {
    assertOutsider(this, name);
  },
);

/** 18歳の恩だけがある状態から、45歳でなつが困るところをやり直す。 */
const restart = (world: MatchWorld, asked?: string) => {
  world.state = advanceTo(begin(3, world.context), 18, world.context);
  everyoneChooses(world, { はる: '進学', なつ: 'ゆずる' });
  troubled(world, 'なつ');
  if (asked) ask(world, 'なつ', asked);
};

Given(
  '{string} には {string} への恩がない',
  function (this: MatchWorld, receiver: string, giver: string) {
    assert.deepEqual(gratitudeOf(this.state, receiver, giver), []);
  },
);

When(
  '{string} に頼まれた {string} が「断る」を選ぶ',
  function (this: MatchWorld, from: string, name: string) {
    restart(this, name);
    reply(this, name, from, 'refuse');
  },
);

When(
  '{string} に頼まれた {string} が「助ける」を選ぶ',
  function (this: MatchWorld, from: string, name: string) {
    restart(this, name);
    reply(this, name, from, 'help');
  },
);

Then(
  '{string} と {string} の仲が悪くなる量は、{string} が断ったときより小さい',
  function (this: MatchWorld, a: string, from: string, owing: string) {
    const lost = lostCloseness(this, a);
    assert.equal(lostCloseness(this, from), lost);
    restart(this, owing);
    reply(this, owing, from, 'refuse');
    assert.ok(lost < lostCloseness(this, owing));
  },
);

Then(
  '{string} の {string} への恩は残っていない',
  function (this: MatchWorld, receiver: string, giver: string) {
    assert.ok(
      gratitudeOf(this.state, receiver, giver).every(
        ({ status }) => status !== 'open',
      ),
    );
  },
);

Given(
  '{string} は {string} を断った',
  function (this: MatchWorld, name: string, from: string) {
    reply(this, name, from, 'refuse');
  },
);

When('後の節目で {string} が困る', function (this: MatchWorld, name: string) {
  everyoneChooses(this, { [name]: '困る' });
});

const candidatesOf = (state: MatchState, name: string) => {
  const { task } = viewFor(state, name);
  assert.ok(task.kind === 'askForHelp');
  return task.candidates;
};

Then(
  '{string} は {string} に頼めない',
  function (this: MatchWorld, name: string, to: string) {
    assert.ok(!candidatesOf(this.state, name).some(({ id }) => id === to));
    assert.throws(() => askForHelp(this.state, name, to, this.context), {
      name: 'RuleViolation',
    });
  },
);

Then(
  '{string} の記録に、45 歳で恩のある {string} を断ったことが残る',
  function (this: MatchWorld, name: string, from: string) {
    const milestone: Milestone = 45;
    assert.ok(
      this.state.records.some(
        (record) =>
          record.type === 'refused' &&
          record.sibling === name &&
          record.to === from &&
          record.owed &&
          record.milestone === milestone,
      ),
    );
  },
);

When('別の節目で {string} が困る', function (this: MatchWorld, name: string) {
  restart(this);
  assert.equal(viewFor(this.state, name).task.kind, 'askForHelp');
});

Then(
  '{string} は、{string} に頼む、{string} に頼む、だれにも頼らない、から選べる',
  function (this: MatchWorld, name: string, a: string, b: string) {
    assert.deepEqual(
      candidatesOf(this.state, name).map(({ id }) => id),
      [a, b],
    );
    for (const to of [a, b, null]) {
      assert.doesNotThrow(() => askForHelp(this.state, name, to, this.context));
    }
  },
);

Then(
  '{string} だけが自分に恩があることが見える',
  function (this: MatchWorld, owing: string) {
    const owingIds = candidatesOf(this.state, 'なつ')
      .filter(({ owesMe }) => owesMe)
      .map(({ id }) => id);
    assert.deepEqual(owingIds, [owing]);
  },
);

When(
  '別の節目で困った {string} が、だれにも頼らないことを選ぶ',
  function (this: MatchWorld, name: string) {
    restart(this);
    ask(this, name, null);
  },
);

Then(
  '{string} と、ほかの2人のきょうだい仲は変わらない',
  function (this: MatchWorld, name: string) {
    for (const id of [name, ...other(this.state, name)]) {
      assert.equal(lostCloseness(this, id), 0);
    }
  },
);

const setSlack = (
  world: MatchWorld,
  name: string,
  money: number,
  freeTime: number,
) => {
  world.state = withPillars(world.state, name, { money, freeTime });
  world.before = world.state;
};

Given(
  '{string} のお金の柱は {int}、自分の時間の柱は {int} である',
  function (this: MatchWorld, name: string, money: number, time: number) {
    setSlack(this, name, money, time);
  },
);

Given(
  '{string} のお金と自分の時間は、どちらも 0 である',
  function (this: MatchWorld, name: string) {
    setSlack(this, name, 0, 0);
  },
);

When(
  '{string} に {string} の頼みが届く',
  function (this: MatchWorld, name: string, from: string) {
    this.options = (['help', 'refuse'] as const).filter((answer) => {
      try {
        answerRequest(this.state, name, from, answer, this.context);
        return true;
      } catch {
        return false;
      }
    });
    const { task } = viewFor(this.state, name);
    assert.ok(task.kind === 'answerRequests');
    assert.equal(task.requests[0]?.canHelp, this.options.includes('help'));
  },
);

Then(
  /^"([^"]*)" が選べるのは 「断る」だけである$/,
  function (this: MatchWorld, name: string) {
    assert.ok(find(this.state, name));
    assert.deepEqual(this.options, ['refuse']);
  },
);

Then(
  /^"([^"]*)" が選べるのは 「助ける」と「断る」である$/,
  function (this: MatchWorld, name: string) {
    assert.ok(find(this.state, name));
    assert.deepEqual(this.options, ['help', 'refuse']);
  },
);

Then(
  '{string} と {string} の仲は、余裕があるのに断ったときと同じだけ悪くなる',
  function (this: MatchWorld, name: string, from: string) {
    this.gap = lostCloseness(this, name);
    restart(this, name);
    reply(this, name, from, 'refuse');
    assert.equal(lostCloseness(this, name), this.gap);
  },
);

const refusalSeenBy = (state: MatchState, viewer: string) =>
  viewFor(state, viewer).records.find(({ type }) => type === 'refused');

Then(
  '{string} には、余裕がなくて助けられないことが見える',
  function (this: MatchWorld, name: string) {
    assert.ok(Object.hasOwn(refusalSeenBy(this.state, name) ?? {}, 'forced'));
  },
);

Then(
  '{string} と {string} には、{string} が断ったことだけが見える',
  function (this: MatchWorld, a: string, b: string, name: string) {
    for (const viewer of [a, b]) {
      const seen = refusalSeenBy(this.state, viewer);
      assert.equal(seen?.sibling, name);
      assert.ok(!Object.hasOwn(seen, 'forced'));
    }
  },
);

Given(
  '同じ節目で {string} と {string} が困っている',
  function (this: MatchWorld, a: string, b: string) {
    this.state = advanceTo(begin(3, this.context), 45, this.context);
    troubled(this, a, b);
  },
);

When(
  '{string} がだれに頼むかを選ぶ',
  function (this: MatchWorld, name: string) {
    this.view = viewFor(this.state, name);
  },
);

Then(
  '{string} は、{string} に頼む、だれにも頼らない、から選べる',
  function (this: MatchWorld, name: string, to: string) {
    assert.deepEqual(
      candidatesOf(this.state, name).map(({ id }) => id),
      [to],
    );
    assert.doesNotThrow(() => askForHelp(this.state, name, null, this.context));
  },
);

Then('{string} には頼めない', function (this: MatchWorld, to: string) {
  assert.throws(
    () => askForHelp(this.state, this.view.me.id, to, this.context),
    { name: 'RuleViolation' },
  );
});

Given(
  '{string} と {string} の 2 人で対戦している',
  function (this: MatchWorld, a: string, b: string) {
    this.state = advanceTo(begin(2, this.context), 45, this.context);
    assert.deepEqual(other(this.state), [a, b]);
  },
);

When('同じ節目で 2 人とも困る', function (this: MatchWorld) {
  troubled(this, ...other(this.state));
});

Then(
  '2 人とも頼む相手がなく、受け入れると、きょうだい以外からの小さな助けが届く',
  function (this: MatchWorld) {
    for (const id of other(this.state)) {
      assert.deepEqual(candidatesOf(this.state, id), []);
      this.state = askForHelp(this.state, id, null, this.context);
    }
    for (const id of other(this.state)) assertOutsider(this, id);
  },
);

Then('2 人のきょうだい仲は変わらない', function (this: MatchWorld) {
  for (const id of other(this.state)) assert.equal(lostCloseness(this, id), 0);
});

Given(
  '{string} には、{int} 回助けられるだけの余裕がある',
  function (this: MatchWorld, name: string, times: number) {
    this.state = advanceTo(begin(3, this.context), 45, this.context);
    setSlack(this, name, times, 0);
  },
);

Given(
  '{string} と {string} が、同じ節目で {string} に頼んだ',
  function (this: MatchWorld, a: string, b: string, to: string) {
    troubled(this, a, b);
    ask(this, a, to);
    ask(this, b, to);
  },
);

When(
  '{string} が 2 人とも「助ける」を選ぶ',
  function (this: MatchWorld, name: string) {
    for (const from of other(this.state, name)) reply(this, name, from, 'help');
  },
);

Then(
  '{string} と {string} は 2 人とも立ち直る',
  function (this: MatchWorld, a: string, b: string) {
    assertRecovered(this, a, 2);
    assertRecovered(this, b, 2);
  },
);

Then(
  '{string} のお金か自分の時間が、{int} 回分減る',
  function (this: MatchWorld, name: string, times: number) {
    assert.equal(slack(this.state, name), slack(this.before, name) - times);
  },
);

When(
  '{string} が {string} に「助ける」を選ぶ',
  function (this: MatchWorld, name: string, from: string) {
    reply(this, name, from, 'help');
  },
);

Then(
  '{string} が {string} に選べるのは「断る」だけである',
  function (this: MatchWorld, name: string, from: string) {
    assert.throws(
      () => answerRequest(this.state, name, from, 'help', this.context),
      { name: 'RuleViolation' },
    );
    assert.doesNotThrow(() =>
      answerRequest(this.state, name, from, 'refuse', this.context),
    );
  },
);

When(
  '同じ識別子のきょうだい2人で対戦を始めようとする',
  function (this: MatchWorld) {
    this.startDuplicate = () =>
      startMatch(
        {
          lifeLength: 'short',
          siblings: [
            { id: 'p1', name: 'あき' },
            { id: 'p1', name: 'はる' },
          ],
        },
        contextOf(),
      );
  },
);
Then('識別子の重複で開始を断られる', function (this: MatchWorld) {
  assert.throws(this.startDuplicate, /識別子/);
});

Given(
  '{string} には {string} への30歳の恩も残っている',
  function (this: MatchWorld, receiver: string, giver: string) {
    this.state = {
      ...this.state,
      gratitudes: [
        ...this.state.gratitudes,
        { receiver, giver, milestone: 30, status: 'open' },
      ],
    };
  },
);
Then(
  '{string} の {string} への恩は30歳の分だけが残る',
  function (this: MatchWorld, receiver: string, giver: string) {
    const owed = gratitudeOf(this.state, receiver, giver);
    assert.deepEqual(
      owed.filter((g) => g.status === 'open').map((g) => g.milestone),
      [30],
    );
  },
);
