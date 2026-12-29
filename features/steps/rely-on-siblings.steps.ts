import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { PERSONALITIES } from '../../src/domain/computer/personality.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { LifePillars } from '../../src/domain/life-catalog/types.ts';
import { act, type Action } from '../../src/domain/match/action.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  advanceTo,
  ageOf,
  chooseUnread as choose,
  finishEvent,
  begin,
  catalogOf,
  choice,
  chooseAll,
  contextOf,
  familyScene,
  find,
  fullScenes,
  plainScene,
  setOut,
  skipReads,
  troubleChoice,
  withPillars,
} from '../../tests/match-fixture.ts';

interface PinchWorld extends World {
  state: MatchState;
  before: MatchState;
  chosen: ReadonlySet<string>;
}

const risky = () => [
  choice('はい', {
    aftermaths: [{ tone: 'good', text: 'うまくいった', pillars: { work: 1 } }],
  }),
  troubleChoice(),
];
const catalog = catalogOf([
  ...fullScenes.filter(({ milestone }) => milestone !== 22),
  familyScene(18, [choice('就職'), troubleChoice()]),
  familyScene(45, [choice('就職'), troubleChoice()]),
  ...['会社', '工場', '店'].map((id) =>
    plainScene(id, 22, { choices: risky() }),
  ),
]);
/** 偶然の値が0なら、堅実はうまくいき、全力は失敗する。 */
const lucky = contextOf(catalog, () => 0);
const PLENTY: LifePillars = {
  work: 3,
  money: 3,
  love: 3,
  siblings: 3,
  freeTime: 3,
};

/** 22歳の番は、いつも「あき」から始まるようにする。 */
const reach = (age: Milestone) =>
  advanceTo(
    { ...advanceTo(begin(3, lucky), 15, lucky), turnRounds: 0 },
    age,
    lucky,
  );
const perform = (world: PinchWorld, name: string, action: Action) => {
  world.before = world.state;
  world.state = act(world.state, name, action, lucky);
};
/** 22歳の番で、悪い結果になる。 */
const fail = (world: PinchWorld, name: string) => {
  world.state = skipReads(
    act(world.state, name, { kind: 'choose', choiceId: '困る' }, lucky),
    lucky,
  );
};
const pinchOf = (state: MatchState, name: string) => {
  const { task } = viewFor(state, name);
  assert.ok(task.kind === 'askForHelp', task.kind);
  return task;
};

Given('{string} の 22 歳の番である', function (this: PinchWorld, name: string) {
  this.state = reach(22);
  assert.equal(viewFor(this.state, name).turn?.sibling, name);
});
When('{string} によい結果が出る', function (this: PinchWorld, name: string) {
  perform(this, name, { kind: 'choose', choiceId: 'はい' });
  this.state = skipReads(this.state, lucky);
  const last = this.state.records.findLast(({ type }) => type === 'chose');
  assert.ok(last?.type === 'chose' && last.tone === 'good');
});
const assertTurn = (world: PinchWorld, name: string) => {
  assert.equal(viewFor(world.state, name).onMap, name);
};
Then(
  '何も聞かれず、{string} の番になる',
  function (this: PinchWorld, name: string) {
    assertTurn(this, name);
  },
);

When(
  /^"([^"]*)" が(悪い結果になる|全力で失敗する)$/,
  function (this: PinchWorld, name: string, how: string) {
    if (how === '悪い結果になる') {
      fail(this, name);
      return;
    }
    this.state = skipReads(
      act(
        this.state,
        name,
        { kind: 'choose', choiceId: 'はい', effort: 'all' },
        lucky,
      ),
      lucky,
    );
  },
);
Then(
  '{string} は、{string} に頼る、{string} に頼る、自分で立て直す、受け入れる、から選べる',
  function (this: PinchWorld, name: string, a: string, b: string) {
    this.state = withPillars(this.state, name, PLENTY);
    const task = pinchOf(this.state, name);
    assert.deepEqual(
      task.candidates.map(({ id }) => id),
      [a, b],
    );
    const actions: Action[] = [
      { kind: 'askForHelp', to: a },
      { kind: 'askForHelp', to: b },
      { kind: 'standAlone' },
      { kind: 'askForHelp', to: null },
    ];
    for (const action of actions)
      assert.doesNotThrow(() => act(this.state, name, action, lucky));
  },
);

When(
  '18 歳の家族の場面で、{string} と {string} がピンチになる',
  function (this: PinchWorld, a: string, b: string) {
    this.state = chooseAll(reach(18), { [a]: '困る', [b]: '困る' }, lucky);
  },
);
Then(
  '{string} と {string} の画面に、同時に立ち直り方が出る',
  function (this: PinchWorld, a: string, b: string) {
    for (const name of [a, b]) assert.ok(pinchOf(this.state, name));
  },
);

Given(
  '仕事がピンチの {string} は、自分の時間にいちばん余裕がある',
  function (this: PinchWorld, name: string) {
    this.state = reach(22);
    fail(this, name);
    this.state = withPillars(this.state, name, { ...PLENTY, freeTime: 5 });
  },
);
When(
  '{string} が「自分で立て直す」を選ぶ',
  function (this: PinchWorld, name: string) {
    perform(this, name, { kind: 'standAlone' });
  },
);
Then(
  '{string} の仕事は 2 上がり、自分の時間は 1 下がる',
  function (this: PinchWorld, name: string) {
    assert.deepEqual(find(this.state, name).pillars, {
      ...PLENTY,
      work: 5,
      freeTime: 4,
    });
  },
);
Then(
  'どの柱が下がるかは、選ぶ前に {string} に見えていた',
  function (this: PinchWorld, name: string) {
    assert.equal(pinchOf(this.before, name).spare, 'freeTime');
  },
);

Given(
  '仕事がピンチの {string} は、ほかの柱がすべて 0 である',
  function (this: PinchWorld, name: string) {
    this.state = reach(22);
    fail(this, name);
    const none = { money: 0, love: 0, siblings: 0, freeTime: 0 };
    this.state = withPillars(this.state, name, none);
  },
);
Then(
  '{string} は「自分で立て直す」を選べない',
  function (this: PinchWorld, name: string) {
    assert.equal(pinchOf(this.state, name).spare, null);
    assert.throws(() => act(this.state, name, { kind: 'standAlone' }, lucky), {
      name: 'RuleViolation',
    });
  },
);

const openTo = (state: MatchState, receiver: string, giver: string) =>
  state.gratitudes.filter(
    (each) =>
      each.receiver === receiver &&
      each.giver === giver &&
      each.status === 'open',
  );
const relyOn = (world: PinchWorld, name: string, helper: string) => {
  perform(world, name, { kind: 'askForHelp', to: helper });
  perform(world, helper, { kind: 'answer', from: name, answer: 'help' });
};
Given(
  'ピンチの {string} が、恩のない {string} に助けてもらった',
  function (this: PinchWorld, name: string, helper: string) {
    this.state = reach(22);
    fail(this, name);
    this.state = withPillars(this.state, helper, PLENTY);
    assert.deepEqual(openTo(this.state, name, helper), []);
    relyOn(this, name, helper);
  },
);
Then(
  '{string} には {string} への恩が残る',
  function (this: PinchWorld, name: string, helper: string) {
    assert.equal(openTo(this.state, name, helper).length, 1);
  },
);
When(
  '後の節目で、ピンチの {string} を {string} が助ける',
  function (this: PinchWorld, name: string, helper: string) {
    this.state = setOut(this.state, lucky);
    // 22歳の残りの人の番を終えてから、先へ進む。
    while (ageOf(this.state) === 22) {
      const { turn } = viewFor(this.state, name);
      this.state = finishEvent(
        choose(this.state, turn?.sibling ?? '', 'はい', lucky),
        lucky,
      );
    }
    this.state = advanceTo(this.state, 45, lucky);
    this.state = chooseAll(this.state, { [name]: '困る' }, lucky);
    this.state = withPillars(this.state, helper, PLENTY);
    relyOn(this, name, helper);
  },
);
Then(
  '恩は返され、{string} に新しい恩は残らない',
  function (this: PinchWorld, name: string) {
    assert.deepEqual(openTo(this.state, 'あき', name), []);
    assert.deepEqual(openTo(this.state, name, 'あき'), []);
  },
);

const recoverySeenBy = (state: MatchState, viewer: string) => {
  const record = viewFor(state, viewer).records.findLast(
    ({ type }) => type === 'recovered',
  );
  assert.ok(record?.type === 'recovered');
  return record;
};
Then(
  '{string} には、{string} が自分で立て直したことだけが見える',
  function (this: PinchWorld, viewer: string, name: string) {
    const record = recoverySeenBy(this.state, viewer);
    assert.equal(record.sibling, name);
    assert.equal(record.by, 'self');
    assert.ok(!Object.hasOwn(record, 'changes'));
  },
);
Then(
  '{string} には、動いた柱も見える',
  function (this: PinchWorld, name: string) {
    assert.deepEqual(recoverySeenBy(this.state, name).changes, {
      work: 2,
      freeTime: -1,
    });
  },
);

Given(
  '{string} は、おまかせになっている',
  function (this: PinchWorld, name: string) {
    this.state = reach(22);
    assert.equal(viewFor(this.state, name).turn?.sibling, name);
  },
);
When(
  'おまかせの {string} が悪い結果になる',
  function (this: PinchWorld, name: string) {
    fail(this, name);
    const action = entrust(viewFor(this.state, name), catalog, lucky.random);
    assert.ok(action);
    perform(this, name, action);
  },
);
Then(
  '少しだけ立ち直って、{string} の番になる',
  function (this: PinchWorld, name: string) {
    assert.equal(recoverySeenBy(this.state, 'あき').by, 'outsider');
    assertTurn(this, name);
    assert.equal(ageOf(this.state), 22);
  },
);

When(
  'コンピューターだけの対戦を {int} 回行う',
  function (this: PinchWorld, times: number) {
    const chosen = new Set<string>();
    for (let seed = 1; seed <= times; seed += 1) {
      const context = { catalog: lifeCatalog, random: seededRandom(seed) };
      let state = begin(3, context);
      while (state.phase.kind !== 'finished') {
        for (const [i, { id }] of state.siblings.entries()) {
          const personality = PERSONALITIES[(seed + i) % PERSONALITIES.length];
          assert.ok(personality);
          const view = viewFor(state, id);
          const action = decide(view, lifeCatalog, personality, context.random);
          if (!action) continue;
          if (action.kind === 'standAlone') chosen.add('自分で立て直す');
          if (action.kind === 'askForHelp')
            chosen.add(action.to === null ? '受け入れる' : '頼る');
          state = act(state, id, action, context);
        }
      }
    }
    this.chosen = chosen;
  },
);
Then(
  '頼る、自分で立て直す、受け入れるが、どれも 1 回以上選ばれる',
  function (this: PinchWorld) {
    assert.equal(this.chosen.size, 3);
  },
);
