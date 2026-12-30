import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type {
  LifeCatalog,
  LifeLength,
  SquareKind,
} from '../../src/domain/life-catalog/types.ts';
import { act, type Action } from '../../src/domain/match/action.ts';
import {
  HOME,
  neighborsOf,
  placeOfSquare,
  SQUARES,
} from '../../src/domain/match/board.ts';
import {
  type Card,
  CARDS,
  HAND,
  isForWalk,
  type WalkPlay,
} from '../../src/domain/match/cards.ts';
import {
  type MatchState,
  RuleViolation,
} from '../../src/domain/match/match-state.ts';
import { findScene, isAvailable } from '../../src/domain/match/scenes.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';
import {
  personalityOf,
  playMatch,
  thinker,
} from '../../tests/computer-match.ts';
import {
  begin,
  besideSquare,
  choosePathsOnly,
  find,
} from '../../tests/match-fixture.ts';

interface TownWorld extends World {
  state: MatchState;
  before: MatchState;
  games: MatchState[];
}

const NAMES = ['あき', 'はる', 'なつ'];
/** 隣のマスから、1で止まれるお金のマス。 */
const PAY = lifeCatalog.town.squares.findIndex(
  (kind, square) => kind === 'pay' && neighborsOf(square).includes(square - 1),
);
/** 本物の町で遊ぶ。大事件は混ぜない。 */
const catalog: LifeCatalog = { ...lifeCatalog, upheavals: [] };
const contextWith = (random = () => 0, from = catalog) => ({
  catalog: from,
  random,
});
/** 決めた数を、順に返す。 */
const inOrder = (values: readonly number[]) => {
  let i = 0;
  return () => values[i++] ?? 0;
};
/** その目が出る偶然。 */
const face = (value: number) => (value - 0.5) / 6;

/** 5歳で、全員が進路を決めて、「あき」の番が来たところ。 */
const inTown = (
  from = catalog,
  squares: MatchState['squares'] = {},
): MatchState => {
  const context = contextWith(() => 0, from);
  const born: MatchState = { ...begin(3, context), squares };
  const state = choosePathsOnly(born, context);
  assert.equal(viewFor(state, 'あき').onMap, 'あき');
  return state;
};
const holding = (
  state: MatchState,
  id: string,
  hand: readonly Card[],
): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id ? { ...sibling, hand } : sibling,
  ),
});
const move = (world: TownWorld, action: Action, random = () => 0) => {
  world.before = world.state;
  world.state = act(world.state, 'あき', action, contextWith(random));
};
const reachable = (state: MatchState, id = 'あき') => {
  const { task } = viewFor(state, id);
  return task.kind === 'chooseSpot' ? task.reachable : assert.fail(task.kind);
};
const isToRoll = (state: MatchState, id: string) => {
  assert.equal(viewFor(state, id).onMap, id);
  assert.deepEqual(reachable(state, id), []);
};
const landing = (state: MatchState, viewer: string) => {
  const record = viewFor(state, viewer).records.findLast(
    ({ type }) => type === 'landed',
  );
  return record?.type === 'landed' ? record : assert.fail('止まっていない');
};

// ---- 節目の進み方 ----

Given('"あき" たち3人が、5 歳で進路を決めた', function (this: TownWorld) {
  this.state = inTown();
});
Then(
  '{string} は、サイコロを振るところである',
  function (this: TownWorld, id: string) {
    isToRoll(this.state, id);
  },
);

const LENGTHS: Readonly<Record<string, LifeLength>> = {
  短め: 'short',
  ふつう: 'normal',
  じっくり: 'long',
};
When(
  '「{word}」で、3人が一生を終える',
  function (this: TownWorld, length: string) {
    const players = (['caring', 'competitive', 'dreamer'] as const).map((id) =>
      thinker(personalityOf(id)),
    );
    this.games = playMatch(players, 3, LENGTHS[length] ?? assert.fail(length));
  },
);
Then(
  '全員が、どの節目でも {int} 回ずつ進んでいる',
  function (this: TownWorld, turns: number) {
    const { records, siblings } = this.games.at(-1) ?? assert.fail();
    for (const { id } of siblings) {
      for (const age of MILESTONES) {
        const times = records.filter(
          ({ type, sibling, milestone }) =>
            type === 'landed' && sibling === id && milestone === age,
        );
        assert.equal(times.length, turns);
      }
    }
  },
);

// ---- マス ----

Given('町で {string} の番が来た', function (this: TownWorld, id: string) {
  this.state = inTown();
  isToRoll(this.state, id);
});
Then('全員に、49 のマスの種類が見える', function (this: TownWorld) {
  for (const id of NAMES) {
    const { kinds } = viewFor(this.state, id).board;
    lifeCatalog.town.squares.forEach((kind, square) => {
      // 5歳では、出来事のない場所がある。
      const instead =
        lifeCatalog.town.instead[placeOfSquare(square)] ?? 'happening';
      const mayBe = kind === 'event' ? ['event', instead] : [kind];
      assert.ok(mayBe.includes(kinds[square] ?? 'なし'));
    });
    assert.equal(kinds.length, SQUARES);
  }
});
Given('町に出来事が残っていない', function (this: TownWorld) {
  const scenes = catalog.scenes.filter(({ milestone }) => milestone !== 5);
  this.state = inTown({ ...catalog, scenes });
});
Then(
  '出来事マスは、場所に合った別のマスになっている',
  function (this: TownWorld) {
    const { kinds } = viewFor(this.state, 'あき').board;
    const { squares, instead } = lifeCatalog.town;
    squares.forEach((kind, square) => {
      if (kind !== 'event') return;
      const expected = instead[placeOfSquare(square)] ?? 'happening';
      assert.equal(kinds[square], expected);
    });
    assert.ok(!kinds.includes('event') && !kinds.includes('family'));
  },
);

const KINDS: Readonly<Record<string, SquareKind>> = {
  ひと休み: 'rest',
  まなび: 'study',
  お金: 'pay',
  アイテム: 'item',
  ハプニング: 'happening',
  出来事: 'event',
  家族: 'family',
};
When(
  '{string} が {string} のマスに止まる',
  function (this: TownWorld, id: string, name: string) {
    const kind = KINDS[name] ?? assert.fail(name);
    const square = viewFor(this.state, id).board.kinds.indexOf(kind);
    this.before = this.state;
    this.state = act(
      besideSquare(this.state, square),
      id,
      { kind: 'go', square },
      contextWith(),
    );
  },
);
const grown = ({ before, state }: TownWorld, id: string) => {
  const { pillars } = find(before, id);
  return Object.entries(find(state, id).pillars).flatMap(([pillar, level]) => {
    const change = level - pillars[pillar as keyof typeof pillars];
    return change === 0 ? [] : [{ pillar, change }];
  });
};
const rose = (world: TownWorld, id: string, pillar: string) => {
  const changes = grown(world, id);
  assert.equal(changes.length, 1);
  assert.equal(changes[0]?.pillar, pillar);
  assert.ok(changes[0].change > 0);
};
Then('{string} は、自分の時間が上がる', function (this: TownWorld, id: string) {
  rose(this, id, 'freeTime');
});
Then('{string} は、お金が上がる', function (this: TownWorld, id: string) {
  rose(this, id, 'money');
});
Then('{string} は、進路の得意が育つ', function (this: TownWorld, id: string) {
  const { path, skills } = find(this.before, id);
  const { skill } = path ?? assert.fail();
  assert.deepEqual(find(this.state, id).skills, {
    ...skills,
    [skill]: skills[skill] + 1,
  });
});
Then(
  '{string} は、アイテムが1つ増える',
  function (this: TownWorld, id: string) {
    const { hand } = find(this.before, id);
    const now = find(this.state, id).hand;
    assert.deepEqual(now.slice(0, hand.length), hand);
    assert.equal(now.length, hand.length + 1);
  },
);
Then(
  '{string} は、柱が1つ、上がるか下がる',
  function (this: TownWorld, id: string) {
    assert.equal(grown(this, id).length, 1);
    assert.ok(landing(this.state, id).text);
  },
);
Then(
  '四択は始まらず、{string} の番になる',
  function (this: TownWorld, id: string) {
    isToRoll(this.state, id);
  },
);
Then('{string} だけが、四択を選ぶ', function (this: TownWorld, id: string) {
  for (const each of NAMES) {
    const { task } = viewFor(this.state, each);
    assert.equal(task.kind === 'chooseScene', each === id);
  }
});
Then('全員が、同じ四択を同時に選ぶ', function (this: TownWorld) {
  const scenes = NAMES.map((id) => {
    const { task } = viewFor(this.state, id);
    return task.kind === 'chooseScene' ? task.sceneId : assert.fail(task.kind);
  });
  assert.equal(new Set(scenes).size, 1);
});
When('全員が道を選ぶ', function (this: TownWorld) {
  for (const id of NAMES) {
    const { task, me, support } = viewFor(this.state, id);
    assert.ok(task.kind === 'chooseScene');
    const choice = findScene(catalog, task.sceneId).choices.find(
      (each) => !each.claim && isAvailable(each, me, support),
    );
    this.state = act(
      this.state,
      id,
      { kind: 'choose', choiceId: choice?.id ?? '' },
      contextWith(),
    );
  }
});

Given(
  '{string} がお金のマスにいて、隣の {string} の番が来た',
  function (this: TownWorld, other: string, id: string) {
    this.state = inTown(catalog, { [other]: PAY, [id]: PAY - 1 });
  },
);
When('"あき" が 1 を出す', function (this: TownWorld) {
  move(this, { kind: 'roll' });
});
Then(
  '{string} には、{string} に会えることが見えている',
  function (this: TownWorld, id: string, other: string) {
    const spot = reachable(this.state, id).find(({ square }) => square === PAY);
    assert.deepEqual(spot?.meets, [other]);
  },
);
When('"あき" が、"はる" のいるマスに止まる', function (this: TownWorld) {
  move(this, { kind: 'go', square: PAY });
});
Then(
  '{string} と {string} の仲が、1 ずつ深まっている',
  function (this: TownWorld, id: string, other: string) {
    for (const each of [id, other]) {
      const siblings = grown(this, each).find(
        ({ pillar }) => pillar === 'siblings',
      );
      assert.equal(siblings?.change, 1);
    }
  },
);

Then(
  'わが家のマスには、{string} と {string} がいる',
  function (this: TownWorld, a: string, b: string) {
    const { task } = viewFor(this.state, 'あき');
    assert.ok(task.kind === 'chooseSpot');
    assert.deepEqual(task.spots[HOME]?.meets, [a, b]);
  },
);

Then(
  '{string} にも、{string} の出た目と、止まったマスが見える',
  function (this: TownWorld, viewer: string, id: string) {
    const { sibling, roll, kind, square } = landing(this.state, viewer);
    assert.deepEqual([sibling, roll, kind], [id, 1, 'item']);
    assert.equal(viewFor(this.state, viewer).board.squares[id], square);
  },
);
Then(
  'もらったアイテムと変化は、{string} だけに見える',
  function (this: TownWorld, id: string) {
    for (const viewer of NAMES) {
      const { card, changes } = landing(this.state, viewer);
      assert.equal(card !== undefined, viewer === id);
      assert.equal(changes !== undefined, viewer === id);
    }
  },
);

// ---- アイテム ----

const WALK = CARDS.filter(isForWalk);
Given(
  '{string} が、アイテムを {int} 個持っている',
  function (this: TownWorld, id: string, count: number) {
    this.state = holding(this.state, id, CARDS.slice(0, count));
  },
);
Given(
  '{string} が、アイテムを持っていない',
  function (this: TownWorld, id: string) {
    this.state = holding(this.state, id, []);
  },
);
Given(
  '{string} が、進むためのアイテムを全部持っている',
  function (this: TownWorld, id: string) {
    assert.equal(WALK.length, HAND.max);
    this.state = holding(this.state, id, WALK);
  },
);
Then(
  '{string} のアイテムは {int} 個のままである',
  function (this: TownWorld, id: string, count: number) {
    assert.deepEqual(find(this.state, id).hand, find(this.before, id).hand);
    assert.equal(find(this.state, id).hand.length, count);
  },
);
When(
  '{string} が、ふたごのサイコロを使って {int} と {int} を出す',
  function (this: TownWorld, _id: string, a: number, b: number) {
    const random = inOrder([face(a), face(b)]);
    move(this, { kind: 'roll', use: { card: 'twin' } }, random);
    assert.deepEqual(viewFor(this.state, 'はる').board.dice, [a, b]);
  },
);
When(
  '{string} が、ねらいのサイコロで {int} を出す',
  function (this: TownWorld, _id: string, value: number) {
    move(this, { kind: 'roll', use: { card: 'aim', value } });
  },
);
Then(
  '{string} は、ちょうど {int} マス先に止まれる',
  function (this: TownWorld, id: string, steps: number) {
    // 目的地には、通るときにも止まれる。
    const spots = reachable(this.state, id).filter(({ goal }) => !goal);
    assert.ok(spots.length >= 2);
    for (const { path } of spots) assert.equal(path.length, steps);
  },
);
Then(
  '使ったことが、{string} にも見える',
  function (this: TownWorld, viewer: string) {
    const { board, others } = viewFor(this.state, viewer);
    assert.deepEqual(board.used, { card: 'twin' });
    assert.equal(others.find(({ id }) => id === 'あき')?.cards, 2);
  },
);
Then(
  '{string} は、この番にもう振れない',
  function (this: TownWorld, id: string) {
    const again = { kind: 'roll', use: { card: 'aim', value: 1 } } as const;
    assert.throws(
      () => act(this.state, id, again, contextWith()),
      RuleViolation,
    );
  },
);
Then('{int} の目は出せない', function (this: TownWorld, value: number) {
  const use = { card: 'aim', value } as const;
  assert.throws(
    () => act(this.before, 'あき', { kind: 'roll', use }, contextWith()),
    RuleViolation,
  );
});
When(
  '{string} が、{string} といれかわる',
  function (this: TownWorld, _id: string, to: string) {
    move(this, { kind: 'roll', use: { card: 'swap', to } });
  },
);
Then(
  '{string} と {string} のいるマスが、入れ替わっている',
  function (this: TownWorld, id: string, other: string) {
    const { squares } = viewFor(this.state, 'なつ').board;
    assert.deepEqual([squares[id], squares[other]], [PAY, PAY - 1]);
  },
);
Then(
  '{string} の柱もアイテムも、変わっていない',
  function (this: TownWorld, id: string) {
    assert.deepEqual(find(this.state, id), find(this.before, id));
  },
);
Then(
  '{string} は、進むためのアイテムを使えない',
  function (this: TownWorld, id: string) {
    const uses: WalkPlay[] = [
      { card: 'twin' },
      { card: 'aim', value: 1 },
      { card: 'swap', to: 'はる' },
    ];
    for (const use of uses) {
      assert.throws(
        () => act(this.state, id, { kind: 'roll', use }, contextWith()),
        RuleViolation,
      );
    }
  },
);
Then(
  'だれかが進んだときに、ほかの人の柱もアイテムも減っていない',
  function (this: TownWorld) {
    let count = 0;
    this.games.forEach((state, i) => {
      const { phase } = state;
      const next = this.games[i + 1];
      if (phase.kind !== 'choosingSpot' || !next) return;
      // 節目が変わるときは、進むことのほかにも起きることがある。
      if (next.milestoneIndex !== state.milestoneIndex) return;
      if (next.phase.kind !== 'choosingSpot') return;
      count += 1;
      for (const { id, pillars, hand } of state.siblings) {
        if (id === phase.sibling) continue;
        const after = find(next, id);
        assert.deepEqual(after.hand, hand);
        for (const [pillar, level] of Object.entries(pillars)) {
          assert.ok(after.pillars[pillar as keyof typeof pillars] >= level);
        }
      }
    });
    assert.ok(count > 10);
  },
);
Then(
  'おまかせの {string} は、アイテムを使わずに振る',
  function (this: TownWorld, id: string) {
    const action = entrust(viewFor(this.state, id), catalog, () => 0);
    assert.deepEqual(action, { kind: 'roll' });
  },
);
Then('だれかが、進むためのアイテムを使っている', function (this: TownWorld) {
  const { records } = this.games.at(-1) ?? assert.fail();
  assert.ok(records.some((record) => record.type === 'landed' && record.used));
});
