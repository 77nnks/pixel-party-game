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
import {
  HOME,
  type Landing,
  landingsOf,
  SQUARES,
  type StopSquare,
  rollDie,
} from '../../src/domain/match/board.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { findScene } from '../../src/domain/match/scenes.ts';
import { spotsFor } from '../../src/domain/match/spots.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';
import { RuleViolation } from '../../src/domain/match/match-state.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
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
  chooseGoalsOnly,
  contextOf,
  familyScene,
  find,
  fullScenes,
  plainScene,
  setOut,
  skipReads,
} from '../../tests/match-fixture.ts';

interface PlanWorld extends World {
  state: MatchState;
  before: MatchState;
  went: string;
  games: MatchState[];
  counts: number[];
  from: number;
  open: StopSquare[];
  landings: Landing[];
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
  // 10歳は、家族の場面から行事に続く。
  for (const id of ['あき', 'はる', 'なつ']) {
    const choiceId = keepsMemory && id === 'あき' ? 'はい' : '就職';
    state = act(state, id, { kind: 'choose', choiceId }, context);
  }
  // 15歳は、いつも「あき」から始める。
  state = { ...state, turnRounds: 0 };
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
  // まだだれも、わが家から動いていないことにする。
  return { ...state, squares: {} };
};
const spotsOf = (state: MatchState, name: string) => {
  const { task } = viewFor(state, name);
  return task.kind === 'chooseSpot' ? task.spots : assert.fail(task.kind);
};
const placeOf = (sceneId?: string) =>
  sceneId === undefined ? undefined : findScene(catalog, sceneId).place;
/** そこに止まれる目が出たことにする。 */
const rolledFor = (state: MatchState, square: number): MatchState => {
  const { phase } = state;
  if (phase.kind !== 'choosingSpot') return assert.fail(phase.kind);
  const rolled = [1, 2, 3, 4, 5, 6].map((roll) => ({
    ...state,
    phase: { ...phase, roll },
  }));
  return (
    rolled.find((each) =>
      reachableFor(each, phase.sibling).some((spot) => spot.square === square),
    ) ?? assert.fail('届く目がない')
  );
};
const reachableFor = (state: MatchState, name: string) => {
  const { task } = viewFor(state, name);
  return task.kind === 'chooseSpot' ? task.reachable : assert.fail(task.kind);
};
const goTo = (world: PlanWorld, name: string, place: string) => {
  const spot =
    spotsOf(world.state, name).find(
      ({ sceneId }) => placeOf(sceneId) === place,
    ) ?? assert.fail(place);
  world.went = spot.sceneId ?? assert.fail(place);
  world.state = act(
    rolledFor(world.state, spot.square),
    name,
    { kind: 'go', square: spot.square },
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
Then('全員が選び終えると、サイコロを振る番になる', function (this: PlanWorld) {
  chooseFocus(this, 'はる', 'love');
  assert.equal(viewFor(this.state, 'なつ').task.kind, 'chooseFocus');
  chooseFocus(this, 'なつ', 'work');
  assert.equal(viewFor(this.state, 'なつ').onMap, 'あき');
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
  this.state = setOut(this.state, context);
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
    const spots = spotsOf(this.state, 'あき').filter(
      ({ sceneId }) => sceneId !== undefined,
    );
    assert.ok(spots.length >= 4);
    // 3か所に、2つずつある。
    const places = spots.map(({ sceneId }) => placeOf(sceneId));
    assert.equal(new Set(places).size, 3);
    const titles = spots.map(
      ({ sceneId }) => findScene(catalog, sceneId ?? '').title,
    );
    assert.equal(new Set(titles).size, spots.length);
  },
);
When(
  '{string} が 2 つ目の場所へ行く',
  function (this: PlanWorld, name: string) {
    const places = spotsOf(this.state, name).flatMap(
      ({ sceneId }) => placeOf(sceneId) ?? [],
    );
    goTo(this, name, [...new Set(places)][1] ?? '');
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
    const next = () =>
      entrust(viewFor(this.state, name), catalog, () => 0) ??
      assert.fail('選ばない');
    assert.deepEqual(next(), { kind: 'roll' });
    this.state = act(this.state, name, next(), context);
    const story = spotsOf(this.state, name).find(
      ({ sceneId }) => sceneId === STORY,
    );
    assert.deepEqual(next(), { kind: 'go', square: story?.square });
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
    const there = viewFor(this.before, viewer).board.squares[name];
    for (const { square, meets } of spotsOf(this.before, viewer)) {
      const expected = square === there ? [name] : [];
      assert.deepEqual(
        meets.filter((id) => id === name),
        expected,
      );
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
  /^"([^"]*)" の画面には、"([^"]*)" が「(.*)」と出る$/,
  function (this: PlanWorld, viewer: string, name: string, action: string) {
    const guide = turnGuideOf(
      viewFor(this.state, viewer),
      { kind: 'now' },
      catalog,
    );
    assert.equal(guide.title, `${name}の番`);
    assert.equal(guide.action, action);
    assert.equal(guide.isMyMove, false);
  },
);

When('「短め」で、全員が一生を終える', function (this: PlanWorld) {
  const players = (['caring', 'competitive', 'dreamer'] as const).map((id) =>
    thinker(personalityOf(id)),
  );
  this.games = playMatch(players, 5);
});
Then('どの年齢でも、全員が行き先を選んでいる', function (this: PlanWorld) {
  for (const { id } of this.games[0]?.siblings ?? []) {
    const ages = this.games.flatMap((state) =>
      state.phase.kind === 'choosingSpot' && state.phase.sibling === id
        ? [ageOf(state)]
        : [],
    );
    assert.deepEqual([...new Set(ages)], MILESTONES);
  }
});

// ---- 031 町のすごろく ----

Given(
  '15 歳の節目で、{string} の番が来た',
  function (this: PlanWorld, name: string) {
    this.state = openMap();
    assert.equal(viewFor(this.state, name).onMap, name);
  },
);
Then(
  '{string} は、サイコロを振ることだけができる',
  function (this: PlanWorld, name: string) {
    assert.deepEqual(reachableFor(this.state, name), []);
    for (const { square } of spotsOf(this.state, name)) {
      assert.throws(
        () => act(this.state, name, { kind: 'go', square }, context),
        RuleViolation,
      );
    }
  },
);
Then(
  '出来事のあるマスと、全員がわが家にいることが見える',
  function (this: PlanWorld) {
    const { board } = viewFor(this.state, 'はる');
    const events = board.kinds.flatMap((kind, square) =>
      kind === 'event' ? [square] : [],
    );
    assert.deepEqual(events, [4, 5, 6, 8, 9, 10, 20, 21, 22]);
    assert.deepEqual(board.squares, { あき: HOME, はる: HOME, なつ: HOME });
    assert.equal(board.roll, null);
  },
);

When('{int} 回サイコロを振る', function (this: PlanWorld, times: number) {
  const random = seededRandom(1);
  this.counts = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < times; i += 1) {
    const roll = rollDie(random);
    this.counts[roll] = (this.counts[roll] ?? 0) + 1;
  }
});
Then(
  '1 から 6 の目が、それぞれ {int} 回から {int} 回出る',
  function (this: PlanWorld, from: number, to: number) {
    const [never, ...counts] = this.counts;
    assert.equal(never, 0);
    assert.equal(counts.length, 6);
    assert.ok(counts.every((count) => count >= from && count <= to));
  },
);

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
Given('町のマス {int} にいる', function (this: PlanWorld, from: number) {
  this.from = from;
  this.open = Array.from({ length: SQUARES }, (_, square) => ({
    square,
    passable: false,
  }));
});
Given(
  'マス {int} に「あの日の続き」がある',
  function (this: PlanWorld, story: number) {
    this.open = this.open.map(({ square }) => ({
      square,
      passable: square === story,
      stayable: square === story,
    }));
  },
);
When('{int} の目が出る', function (this: PlanWorld, roll: number) {
  this.landings = landingsOf(this.open, this.from, roll);
});
Then(/^マス ([\d ]+) に止まれる$/, function (this: PlanWorld, text: string) {
  assert.deepEqual(
    this.landings.map(({ square }) => square).sort((a, b) => a - b),
    numbers(text),
  );
});

When('{string} がサイコロを振る', function (this: PlanWorld, name: string) {
  this.state = act(this.state, name, { kind: 'roll' }, context);
});
Then(
  '{string} は、止まれるマスのほかには行けない',
  function (this: PlanWorld, name: string) {
    const reachable = reachableFor(this.state, name);
    // 目は1。隣のマスに止まれる。
    assert.deepEqual(
      reachable.map(({ square }) => square),
      [2, 1],
    );
    for (const { square } of spotsOf(this.state, name)) {
      const go = () => act(this.state, name, { kind: 'go', square }, context);
      if (reachable.some((spot) => spot.square === square)) go();
      else assert.throws(go, RuleViolation);
    }
    assert.throws(
      () => act(this.state, name, { kind: 'roll' }, context),
      /もう振っています/,
    );
  },
);
When(
  '{string} がサイコロを振って進む',
  function (this: PlanWorld, name: string) {
    // 学校の隣から始める。
    this.state = { ...this.state, squares: { [name]: 3 } };
    this.state = act(this.state, name, { kind: 'roll' }, context);
    const spot =
      reachableFor(this.state, name).find(({ sceneId }) => sceneId) ??
      assert.fail('止まれない');
    this.from = spot.square;
    this.state = act(
      this.state,
      name,
      { kind: 'go', square: spot.square },
      context,
    );
  },
);
Then(
  '{string} は、止まったマスにいる',
  function (this: PlanWorld, name: string) {
    takePath(this, name);
    const { squares } = viewFor(this.state, 'はる').board;
    assert.equal(squares[name], this.from);
    assert.equal(squares['はる'], HOME);
  },
);
Then(
  '{string} にも、{string} の出た目と、全員がいるマスが見える',
  function (this: PlanWorld, viewer: string, name: string) {
    assert.deepEqual(
      viewFor(this.state, viewer).board,
      viewFor(this.state, name).board,
    );
    assert.equal(viewFor(this.state, viewer).board.roll, 1);
  },
);
Then(
  '{string} には、{string} の行き先の出来事は見えない',
  function (this: PlanWorld, viewer: string, name: string) {
    const seen = JSON.stringify(viewFor(this.state, viewer));
    for (const { sceneId } of spotsOf(this.state, name)) {
      if (sceneId) assert.ok(!seen.includes(sceneId));
    }
  },
);
When(
  '{string} の番を、おまかせで進める',
  function (this: PlanWorld, name: string) {
    for (let i = 0; i < 2; i += 1) {
      const action =
        entrust(viewFor(this.state, name), catalog, () => 0) ?? assert.fail();
      this.state = act(this.state, name, action, context);
    }
  },
);
Then(
  '{string} は、進んでマスに止まっている',
  function (this: PlanWorld, name: string) {
    const record = this.state.records.at(-1);
    assert.ok(record?.type === 'landed');
    assert.equal(record.sibling, name);
    assert.equal(
      viewFor(this.state, 'はる').board.squares[name],
      record.square,
    );
  },
);

Given(
  '{string} には、5 歳と 10 歳の思い出の続きが 22 歳にある',
  function (this: PlanWorld, name: string) {
    const state = openMap();
    const at22 = catalogOf([
      ...(['classroom', 'shopping-street', 'one-room', 'shop'] as const).map(
        (place) => plainScene(`${place}22`, 22, { place }),
      ),
      plainScene('5歳の続き', 22, { followsMemory: '5歳', place: 'office' }),
      plainScene('10歳の続き', 22, {
        followsMemory: '10歳',
        place: 'one-room',
      }),
      ...['はる', 'なつ'].map((id) => plainScene(id, 22)),
    ]);
    const sibling = { ...find(state, name), memories: ['5歳', '10歳'] };
    const { spots } = spotsFor(at22, 22, state, sibling, () => 0);
    this.state = {
      ...state,
      phase: { kind: 'choosingSpot', sibling: name, spots, roll: null },
    };
  },
);
When(
  '22 歳で、{string} がサイコロを振って 1 を出す',
  function (this: PlanWorld, name: string) {
    this.state = act(this.state, name, { kind: 'roll' }, context);
    assert.equal(viewFor(this.state, name).board.roll, 1);
  },
);
Then(
  /^"([^"]*)" は、遠くにある (5|10) 歳の思い出の続きに(止まれる|は止まれない)$/,
  function (this: PlanWorld, name: string, age: string, can: string) {
    const ids = reachableFor(this.state, name).map(({ sceneId }) => sceneId);
    assert.equal(ids.includes(`${age}歳の続き`), can === '止まれる');
  },
);
