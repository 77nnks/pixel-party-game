import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { deedsOf } from '../../src/application/stakes.ts';
import { turnGuideOf } from '../../src/application/turn-guide.ts';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import {
  LIFE_PILLARS,
  type LifePillar,
} from '../../src/domain/life-catalog/types.ts';
import { act } from '../../src/domain/match/action.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { findScene } from '../../src/domain/match/scenes.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { awaited } from '../../src/domain/minigame/contest.ts';
import {
  personalityOf,
  playMatch,
  thinker,
} from '../../tests/computer-match.ts';
import {
  advanceTo,
  ageOf,
  begin,
  catalogOf,
  choice,
  chooseAll,
  chooseGoalsOnly,
  chooseUnread,
  contextOf,
  familyScene,
  find,
  fullScenes,
  plainScene,
  skipReads,
} from '../../tests/match-fixture.ts';

interface PlanWorld extends World {
  state: MatchState;
  before: MatchState;
  went: string;
  games: MatchState[];
}

const moves = (id: string, work: number) =>
  choice(id, {
    aftermaths: [
      { tone: work > 0 ? 'good' : 'bad', text: id, pillars: { work } },
    ],
  });
const STORY = '続き';
const catalog = catalogOf([
  familyScene(5),
  familyScene(10, [
    choice('はい', { memory: '犬を拾った' }),
    choice('就職'),
    choice('いいえ'),
  ]),
  familyScene(18, [choice('就職'), moves('伸びる', 1), moves('失う', -1)]),
  plainScene(STORY, 15, {
    followsMemory: '犬を拾った',
    place: 'living-room',
  }),
  ...(['classroom', 'shopping-street', 'shop'] as const).flatMap((place) =>
    [1, 2, 3].map((i) => plainScene(`${place}${i}`, 15, { place })),
  ),
  ...fullScenes.filter(({ milestone }) => milestone !== 15),
]);
const context = contextOf(catalog);

const chooseFocus = (world: PlanWorld, name: string, pillar: LifePillar) => {
  world.state = act(
    world.state,
    name,
    { kind: 'chooseFocus', pillar },
    context,
  );
};

/** 行き先を選ぶところまで進める。番はいつも「あき」から始める。 */
const openMap = (keepsMemory = false): MatchState => {
  let state = advanceTo(begin(3, context), 10, context);
  // 10歳は、家族の場面と、自分の番がある。
  state = chooseAll(state, keepsMemory ? { あき: 'はい' } : {}, context);
  for (let i = 0; i < 3; i += 1) {
    const { turn } = viewFor(state, 'あき');
    state = { ...state, turnRounds: 0 };
    state =
      i < 2
        ? chooseUnread(state, turn?.sibling ?? '', 'はい', context)
        : skipReads(
            act(
              state,
              turn?.sibling ?? '',
              { kind: 'choose', choiceId: 'はい' },
              context,
            ),
            context,
          );
  }
  while (state.phase.kind === 'familyEvent') {
    const [id = ''] = awaited(state.phase.contest);
    state = act(state, id, { kind: 'play', score: 0 }, context);
  }
  for (const { id, focus } of state.siblings) {
    const pillar = focus === 'money' ? 'freeTime' : 'money';
    state = act(state, id, { kind: 'chooseFocus', pillar }, context);
  }
  assert.equal(ageOf(state), 15);
  assert.equal(viewFor(state, 'あき').onMap, 'あき');
  return state;
};
const spotsOf = (state: MatchState, name: string) => {
  const { task } = viewFor(state, name);
  return task.kind === 'chooseSpot' ? task.spots : assert.fail(task.kind);
};
const placeOf = (sceneId: string) => findScene(catalog, sceneId).place;
const goTo = (world: PlanWorld, name: string, place: string) => {
  const spot =
    spotsOf(world.state, name).find(
      ({ sceneId }) => placeOf(sceneId) === place,
    ) ?? assert.fail(place);
  world.went = spot.sceneId;
  world.state = act(
    world.state,
    name,
    { kind: 'go', sceneId: spot.sceneId },
    context,
  );
};
const takePath = (world: PlanWorld, name: string, choiceId = 'はい') => {
  world.state = skipReads(
    act(world.state, name, { kind: 'choose', choiceId }, context),
    context,
  );
};

// ---- 027 今年がんばること ----

Given(
  '5 歳の節目が始まり、今年がんばることを選ぶところである',
  function (this: PlanWorld) {
    this.state = chooseGoalsOnly(begin(3, context), context);
    const { task } = viewFor(this.state, 'あき');
    assert.deepEqual(task, { kind: 'chooseFocus', options: LIFE_PILLARS });
  },
);
When(
  '{string} が、がんばることに「仕事」を選ぶ',
  function (this: PlanWorld, name: string) {
    chooseFocus(this, name, 'work');
  },
);
Then(
  '{string} には、{string} が選び終えたことだけが見える',
  function (this: PlanWorld, viewer: string, name: string) {
    const other = viewFor(this.state, viewer).others.find(
      ({ id }) => id === name,
    );
    assert.equal(other?.decided, true);
    assert.equal(other.focus, null);
  },
);
Then('全員が選び終えると、5 歳の場面が届く', function (this: PlanWorld) {
  chooseFocus(this, 'はる', 'love');
  assert.equal(viewFor(this.state, 'なつ').task.kind, 'chooseFocus');
  chooseFocus(this, 'なつ', 'work');
  assert.equal(viewFor(this.state, 'なつ').task.kind, 'chooseScene');
});

Given(
  '{string} は、5 歳で「仕事」をがんばった',
  function (this: PlanWorld, name: string) {
    this.state = chooseGoalsOnly(begin(3, context), context);
    for (const id of ['あき', 'はる', 'なつ']) {
      chooseFocus(this, id, id === name ? 'work' : 'love');
    }
  },
);
When('10 歳の節目が始まる', function (this: PlanWorld) {
  for (const name of ['あき', 'はる', 'なつ']) takePath(this, name, '就職');
  assert.equal(ageOf(this.state), 10);
});
Then(
  '{string} は、「仕事」のほかの 4 つから選べる',
  function (this: PlanWorld, name: string) {
    const { task } = viewFor(this.state, name);
    assert.ok(task.kind === 'chooseFocus');
    assert.deepEqual(
      task.options,
      LIFE_PILLARS.filter((pillar) => pillar !== 'work'),
    );
    assert.throws(() => {
      chooseFocus(this, name, 'work');
    }, /続けては/);
  },
);

Given(
  '{string} は、仕事をがんばっている',
  function (this: PlanWorld, name: string) {
    const state = advanceTo(begin(3, context), 18, context);
    this.state = {
      ...state,
      trend: null,
      siblings: state.siblings.map((sibling) => ({
        ...sibling,
        focus: sibling.id === name ? 'work' : 'freeTime',
      })),
    };
  },
);
When(
  'がんばる {string} の仕事が {int} 動く道を選ぶ',
  function (this: PlanWorld, name: string, amount: number) {
    this.before = this.state;
    takePath(this, name, amount > 0 ? '伸びる' : '失う');
    takePath(this, 'はる', '就職');
    takePath(this, 'なつ', '就職');
  },
);
Then(
  'がんばる {string} の仕事は {int} 動く',
  function (this: PlanWorld, name: string, amount: number) {
    const moved =
      find(this.state, name).pillars.work -
      find(this.before, name).pillars.work;
    assert.equal(moved, amount);
  },
);
Then(
  '{string} にも、{string} が仕事をがんばっていることが見える',
  function (this: PlanWorld, viewer: string, name: string) {
    const { others } = viewFor(this.state, viewer);
    assert.equal(others.find(({ id }) => id === name)?.focus, 'work');
  },
);
Then(
  '「今年のがんばりが、実った！」と、{string} だけに見える',
  function (this: PlanWorld, name: string) {
    for (const { id } of this.state.siblings) {
      const record = viewFor(this.state, id).records.findLast(
        ({ type, sibling }) => type === 'chose' && sibling === name,
      );
      assert.ok(record?.type === 'chose');
      const texts = deedsOf(record, id, (each) => each).map(({ text }) => text);
      assert.equal(texts.includes('今年のがんばりが、実った！'), id === name);
    }
  },
);

// ---- 028 町の地図 ----

Given(
  '15 歳の節目で、{string} が地図を見ている',
  function (this: PlanWorld, name: string) {
    this.state = openMap();
    assert.ok(spotsOf(this.state, name).length > 0);
  },
);
Then(
  '行き先が 4 つ以上あり、どれにも違う出来事がある',
  function (this: PlanWorld) {
    const spots = spotsOf(this.state, 'あき');
    assert.ok(spots.length >= 4);
    // 3か所しかないので、1か所だけは2つある。
    const places = spots.map(({ sceneId }) => placeOf(sceneId));
    assert.equal(new Set(places).size, 3);
    const titles = spots.map(
      ({ sceneId }) => findScene(catalog, sceneId).title,
    );
    assert.equal(new Set(titles).size, spots.length);
  },
);
When(
  '{string} が 2 つ目の場所へ行く',
  function (this: PlanWorld, name: string) {
    const [, second] = spotsOf(this.state, name);
    goTo(this, name, placeOf(second?.sceneId ?? '') ?? '');
  },
);
Then(
  'その場所の出来事が始まり、{string} が道を選べる',
  function (this: PlanWorld, name: string) {
    assert.deepEqual(viewFor(this.state, name).task, {
      kind: 'chooseScene',
      sceneId: this.went,
    });
  },
);
Then(
  '次の {string} の地図に、その出来事はない',
  function (this: PlanWorld, name: string) {
    takePath(this, 'あき');
    const ids = spotsOf(this.state, name).map(({ sceneId }) => sceneId);
    assert.ok(!ids.includes(this.went));
  },
);

Given(
  '{string} には、10 歳の思い出の続きが 15 歳にある',
  function (this: PlanWorld, name: string) {
    this.before = openMap(true);
    assert.deepEqual(find(this.before, name).memories, ['犬を拾った']);
  },
);
When(/^(?:おまかせの )?"あき" の 15 歳の番が来る$/, function (this: PlanWorld) {
  this.state = this.before;
});
Then('続きのある場所だけに、印が付いている', function (this: PlanWorld) {
  for (const { sceneId, follows } of spotsOf(this.state, 'あき')) {
    assert.equal(follows, sceneId === STORY);
  }
});
Then(
  '{string} は、印のない場所にも行ける',
  function (this: PlanWorld, name: string) {
    goTo(this, name, 'shop');
    assert.equal(viewFor(this.state, name).turn?.sceneId, this.went);
  },
);
Then(
  'おまかせの {string} は、続きのある場所へ行く',
  function (this: PlanWorld, name: string) {
    const view = viewFor(this.state, name);
    assert.deepEqual(
      entrust(view, catalog, () => 0),
      {
        kind: 'go',
        sceneId: STORY,
      },
    );
  },
);

const PLACES: Readonly<Record<string, string>> = {
  商店街: 'shopping-street',
  学校: 'classroom',
};
Given(
  '15 歳で、{string} が商店街へ行った',
  function (this: PlanWorld, name: string) {
    this.state = openMap();
    goTo(this, name, 'shopping-street');
    takePath(this, name);
  },
);
When(
  /^"([^"]*)" [もは](商店街|学校)へ行き、道を選ぶ$/,
  function (this: PlanWorld, name: string, place: string) {
    this.before = this.state;
    goTo(this, name, PLACES[place] ?? '');
    takePath(this, name);
  },
);
Then(
  '選ぶ前に、{string} には {string} に会えることが見えていた',
  function (this: PlanWorld, viewer: string, name: string) {
    for (const { sceneId, meets } of spotsOf(this.before, viewer)) {
      const isThere = placeOf(sceneId) === 'shopping-street';
      assert.deepEqual(meets, isThere ? [name] : []);
    }
  },
);
const closer = (world: PlanWorld, name: string) =>
  find(world.state, name).pillars.siblings -
  find(world.before, name).pillars.siblings;
Then(
  '{string} と {string} のきょうだい仲が {int} ずつ深まる',
  function (this: PlanWorld, a: string, b: string, amount: number) {
    assert.deepEqual([closer(this, a), closer(this, b)], [amount, amount]);
    assert.equal(closer(this, 'なつ'), 0);
  },
);
Then(
  '{string} と {string} のきょうだい仲は動かない',
  function (this: PlanWorld, a: string, b: string) {
    assert.deepEqual([closer(this, a), closer(this, b)], [0, 0]);
  },
);
Then(
  '{string} の画面には、{string} が行き先を選んでいると出る',
  function (this: PlanWorld, viewer: string, name: string) {
    const guide = turnGuideOf(
      viewFor(this.state, viewer),
      { kind: 'now' },
      catalog,
    );
    assert.equal(guide.title, `${name}の番`);
    assert.equal(guide.action, '行き先を選んでいます');
    assert.equal(guide.isMyMove, false);
  },
);

When('「短め」で、全員が一生を終える', function (this: PlanWorld) {
  const players = (['caring', 'competitive', 'dreamer'] as const).map((id) =>
    thinker(personalityOf(id)),
  );
  this.games = playMatch(players, 5);
});
Then(
  '全員が、10、15、22、30、45 歳で 1 回ずつ行き先を選んでいる',
  function (this: PlanWorld) {
    for (const { id } of this.games[0]?.siblings ?? []) {
      const ages = this.games.flatMap((state) =>
        state.phase.kind === 'choosingSpot' && state.phase.sibling === id
          ? [ageOf(state)]
          : [],
      );
      assert.deepEqual([...new Set(ages)], [10, 15, 22, 30, 45]);
    }
  },
);
