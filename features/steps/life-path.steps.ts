import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import {
  type Destination,
  destinationFrom,
} from '../../src/application/life-paths.ts';
import { PLACE_NAMES } from '../../src/application/town.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { Place } from '../../src/domain/life-catalog/script.ts';
import type { Skill } from '../../src/domain/life-catalog/types.ts';
import { act } from '../../src/domain/match/action.ts';
import {
  distancesTo,
  ENTRANCES,
  entranceOf,
  neighborsOf,
  SQUARES,
} from '../../src/domain/match/board.ts';
import {
  destinationOf,
  type LifePath,
  pathOptions,
} from '../../src/domain/match/life-path.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { salaryOf } from '../../src/domain/match/salary.ts';
import { keepStanding } from '../../src/domain/match/standing.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import type { Milestone } from '../../src/domain/shared/types.ts';
import { surveyDreams, type DreamTally } from '../../tests/computer-match.ts';
import {
  advanceTo,
  begin,
  choosePathsOnly,
  contextOf,
  find,
} from '../../tests/match-fixture.ts';

interface PathWorld extends World {
  state: MatchState;
  before: MatchState;
  path: LifePath;
  options: readonly string[];
  study: number;
  destination: Destination;
  marks: Record<string, { mark: number; ease: number }>;
  pay: Record<string, number>;
  tally: Record<string, DreamTally>;
}

const context = contextOf();
const NAMES = ['あき', 'はる', 'なつ'];
const SKILL_IDS: Readonly<Record<string, Skill>> = {
  学び: 'study',
  体: 'body',
  表現: 'expression',
  人: 'social',
  ものづくり: 'craft',
};
const skillOf = (name: string) => SKILL_IDS[name] ?? assert.fail(name);
const childPath = (skill: Skill, stage = 0): LifePath => ({
  skill,
  dream: null,
  stage,
  encores: 0,
});

const heading = (
  state: MatchState,
  id: string,
  path: LifePath,
  skill = 0,
): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id
      ? {
          ...sibling,
          path,
          skills: { ...sibling.skills, [path.skill]: skill },
        }
      : sibling,
  ),
});

/** 目的地の、2マス手前にいる。 */
const nearGoal = (
  path: LifePath,
  skill = 0,
  id = 'あき',
  steps = 2,
): MatchState => {
  // 番が来る前に進路を差し替え、自分の番までの人は先に済ませたことにする。
  const born = choosePathsOnly(begin(3, context), context);
  const goal = entranceOf(destinationOf(path, lifeCatalog));
  const square = distancesTo(goal).indexOf(steps);
  const ready = heading(born, id, path, skill);
  const { phase } = ready;
  assert.ok(phase.kind === 'choosingSpot');
  return {
    ...ready,
    squares: { [id]: square },
    phase: {
      ...phase,
      sibling: id,
      spots: phase.spots.map(({ square, kind, follows }) => ({
        square,
        kind,
        follows,
        meets: [],
        ...(square === goal && { goal: true as const }),
      })),
    },
  };
};
/** 目的地に着いて、試練が始まったところ。 */
const facing = (path: LifePath, skill = 0, id = 'あき'): MatchState => {
  const state = nearGoal(path, skill, id);
  const { phase } = state;
  assert.ok(phase.kind === 'choosingSpot');
  const square = entranceOf(destinationOf(path, lifeCatalog));
  const rolled = { ...state, phase: { ...phase, roll: 5 } };
  const next = act(rolled, id, { kind: 'go', square }, context);
  assert.equal(next.phase.kind, 'trial');
  return next;
};
const trialOf = (state: MatchState, id: string) => {
  const { task } = viewFor(state, id);
  return task.kind === 'playMinigame' && task.trial
    ? task.trial
    : assert.fail(task.kind);
};
const tried = (state: MatchState, viewer: string) => {
  const record = viewFor(state, viewer).records.findLast(
    ({ type }) => type === 'tried',
  );
  return record?.type === 'tried' ? record : assert.fail('試練の記録がない');
};
const finishTrial = (world: PathWorld, id: string, isGood: boolean) => {
  world.before = world.state;
  const { mark } = trialOf(world.state, id);
  world.state = act(
    world.state,
    id,
    { kind: 'play', score: isGood ? mark : mark - 1 },
    context,
  );
};

// ---- 進路 ----

Given('3人が対戦を始めた', function (this: PathWorld) {
  this.state = begin(3, context);
});
When(
  '{string} が進路に {string} を選ぶ',
  function (this: PathWorld, id: string, name: string) {
    const goal = skillOf(name);
    this.state = act(this.state, id, { kind: 'choosePath', goal }, context);
  },
);
Then(
  '全員に、{string} の進路が {string} で、段階が {int} だと見える',
  function (this: PathWorld, id: string, name: string, stage: number) {
    for (const viewer of NAMES) {
      const { me, others } = viewFor(this.state, viewer);
      const seen = [me, ...others].find((each) => each.id === id)?.path;
      assert.equal(seen?.skill, skillOf(name));
      assert.equal(seen.stage, stage);
    }
  },
);
Then('秘密の目標は、だれにも配られていない', function (this: PathWorld) {
  assert.doesNotMatch(JSON.stringify(this.state), /goalId|goalCandidates/);
});

Given(
  '{string} の進路は {string} で、体の得意が {int} 段階ある',
  function (this: PathWorld, id: string, name: string, body: number) {
    const state = heading(begin(3, context), id, childPath(skillOf(name)), 1);
    this.state = {
      ...state,
      siblings: state.siblings.map((sibling) => ({
        ...sibling,
        skills: { ...sibling.skills, body },
      })),
    };
  },
);
When('18 歳の節目が始まる', function (this: PathWorld) {
  this.options = pathOptions(find(this.state, 'あき'), 18, lifeCatalog);
});
Then(
  '{string} が選べる夢は {string} である',
  function (this: PathWorld, _id: string, names: string) {
    const jobs = this.options.map(
      (id) => lifeCatalog.dreams.find((dream) => dream.id === id)?.job,
    );
    assert.deepEqual([...jobs].sort(), names.split('、').sort());
  },
);

Given(
  '{string} は {int} 歳で、段階が {int} である',
  function (this: PathWorld, id: string, age: number, stage: number) {
    const state = advanceTo(begin(3, context), age as Milestone, context);
    const now = find(state, id).path ?? assert.fail();
    // 節目の始めの、進路を選ぶところに戻す。
    const ready = heading(state, id, { ...now, stage });
    this.state = {
      ...ready,
      phase: {
        kind: 'choosingPath',
        options: Object.fromEntries(
          ready.siblings.map((sibling) => [
            sibling.id,
            pathOptions(sibling, age as Milestone, lifeCatalog),
          ]),
        ),
        decided: [],
      },
    };
  },
);
When('{string} が進路を変える', function (this: PathWorld, id: string) {
  const { task } = viewFor(this.state, id);
  assert.ok(task.kind === 'choosePath');
  const goal =
    task.options.find((each) => each !== task.current) ?? assert.fail();
  this.state = act(this.state, id, { kind: 'choosePath', goal }, context);
});
Then(
  '{string} の段階は {int} である',
  function (this: PathWorld, id: string, stage: number) {
    assert.equal(find(this.state, id).path?.stage, stage);
  },
);

Given(
  '{string} の夢は {int} 段階まで進んでいる',
  function (this: PathWorld, id: string, stage: number) {
    this.before = begin(3, context);
    const path = { ...childPath('craft', stage), dream: 'architect' };
    this.state = keepStanding(heading(this.before, id, path), 18);
  },
);
Then(
  '途中の順位で、{string} に {int} 点が加わっている',
  function (this: PathWorld, id: string, points: number) {
    const now = (state: MatchState) =>
      viewFor(state, 'はる').standings.at(-1)?.points[id] ?? assert.fail();
    assert.equal(now(this.state) - now(this.before), points);
  },
);

// ---- 目的地と試練 ----

Given(
  '{string} の進路は {string} で、段階が {int} である',
  function (this: PathWorld, id: string, name: string, stage: number) {
    this.state = nearGoal(childPath(skillOf(name), stage), 0, id, 4);
  },
);
Then(
  '{string} の目的地は {string} で、残りのマス数が見える',
  function (this: PathWorld, id: string, place: string) {
    const { me, board, task } = viewFor(this.state, id);
    const at = board.squares[id] ?? assert.fail();
    const seen = destinationFrom(me.path, at) ?? assert.fail();
    assert.equal(PLACE_NAMES[seen.place], place);
    assert.equal(seen.left, 4);
    assert.ok(task.kind === 'chooseSpot');
    const goals = task.spots.filter(({ goal }) => goal);
    assert.deepEqual(
      goals.map(({ square }) => square),
      [seen.square],
    );
  },
);

Given(
  '{string} の目的地が {int} マス先にある',
  function (this: PathWorld, id: string, steps: number) {
    this.state = nearGoal(childPath('body'), 0, id, steps);
  },
);
When(
  '{string} が {int} の目を出し、目的地で止まる',
  function (this: PathWorld, id: string, roll: number) {
    const random = () => (roll - 0.5) / 6;
    this.state = act(this.state, id, { kind: 'roll' }, { ...context, random });
    const { task } = viewFor(this.state, id);
    assert.ok(task.kind === 'chooseSpot');
    const goal = task.reachable.find((each) => each.goal) ?? assert.fail();
    assert.ok(goal.path.length < roll);
    this.state = act(
      this.state,
      id,
      { kind: 'go', square: goal.square },
      context,
    );
  },
);
Then('{string} の試練が始まる', function (this: PathWorld, id: string) {
  assert.ok(trialOf(this.state, id));
});

Given(
  '{string} の進路は {string} で、公園の試練に挑んでいる',
  function (this: PathWorld, id: string, name: string) {
    this.state = facing(childPath(skillOf(name)), 0, id);
    assert.equal(viewFor(this.state, 'はる').contest?.trial?.place, 'park');
  },
);
Given('{string} が試練に挑んでいる', function (this: PathWorld, id: string) {
  this.state = facing(childPath('body', 1), 1, id);
});
When('{string} が試練に成功する', function (this: PathWorld, id: string) {
  finishTrial(this, id, true);
});
When('{string} が試練に失敗する', function (this: PathWorld, id: string) {
  finishTrial(this, id, false);
});
const placeName = (path: LifePath | null): string =>
  PLACE_NAMES[path ? destinationOf(path, lifeCatalog) : ('' as Place)];
Then(
  '{string} の段階は {int} で、次の目的地は {string} である',
  function (this: PathWorld, id: string, stage: number, place: string) {
    const { path } = find(this.state, id);
    assert.equal(path?.stage, stage);
    assert.equal(placeName(path), place);
  },
);

Given(
  '{string} と {string} が、同じ試練に挑む',
  function (this: PathWorld, a: string, b: string) {
    this.marks = { [a]: { mark: 0, ease: 0 }, [b]: { mark: 0, ease: 0 } };
  },
);
Given(
  '{string} の得意は {string} より {int} 段階育っている',
  function (this: PathWorld, a: string, b: string, more: number) {
    const path = childPath('study', 1);
    this.marks[a] = trialOf(facing(path, 1 + more, a), a);
    this.marks[b] = trialOf(facing(path, 1, b), b);
  },
);
Then('{string} の試練のほうが易しい', function (this: PathWorld, id: string) {
  const [easy, hard] = [this.marks[id], this.marks['はる']];
  assert.ok(easy && hard);
  assert.ok(easy.ease > hard.ease);
  assert.ok(easy.mark < hard.mark);
});
Then(
  '{string} の段階と柱は、下がっていない',
  function (this: PathWorld, id: string) {
    const [before, after] = [find(this.before, id), find(this.state, id)];
    assert.deepEqual(after.path, before.path);
    assert.deepEqual(after.pillars, before.pillars);
  },
);
Then('進路の得意が 1 つ育っている', function (this: PathWorld) {
  const [before, after] = [find(this.before, 'あき'), find(this.state, 'あき')];
  assert.equal(after.skills.body, before.skills.body + 1);
});
Then('同じ目的地の次の試練は、前より易しい', function (this: PathWorld) {
  const { path, skills } = find(this.state, 'あき');
  assert.ok(path);
  const again = trialOf(facing(path, skills.body), 'あき');
  assert.ok(again.ease > trialOf(this.before, 'あき').ease);
});
Then(
  '{string} に、{string} が挑んでいる試練と、その結果が見える',
  function (this: PathWorld, viewer: string, id: string) {
    const { contest } = viewFor(this.state, viewer);
    assert.equal(contest?.occasion, 'trial');
    assert.deepEqual(contest.players, [id]);
    assert.ok(contest.trial?.name);
    finishTrial(this, id, true);
    const { sibling, trial, succeeded } = tried(this.state, viewer);
    assert.deepEqual([sibling, succeeded], [id, true]);
    assert.equal(trial, contest.trial.name);
  },
);

// ---- 給料と、勝ちやすさ ----

Given(
  '{string} は医者、{string} は登山家で、どちらも {int} 段階である',
  function (this: PathWorld, a: string, b: string, stage: number) {
    const averageOf = (skill: Skill, dream: string) => {
      const random = seededRandom(1);
      const path = { ...childPath(skill, stage), dream };
      const times = 1000;
      const all = Array.from(
        { length: times },
        () => salaryOf(path, 30, lifeCatalog, random).money ?? 0,
      );
      return all.reduce((sum, each) => sum + each, 0) / times;
    };
    this.pay = {
      [a]: averageOf('study', 'doctor'),
      [b]: averageOf('body', 'climber'),
    };
  },
);
When('2人がお金のマスに何度も止まる', function (this: PathWorld) {
  assert.equal(Object.keys(this.pay).length, 2);
});
Then(
  '平均の給料は、{string} のほうが {string} より多い',
  function (this: PathWorld, a: string, b: string) {
    assert.ok((this.pay[a] ?? 0) > (this.pay[b] ?? 0));
  },
);

When(
  '夢の組み合わせを変えて、「短め」の 3 人の対戦を {int} 回行う',
  { timeout: 600_000 },
  function (this: PathWorld, games: number) {
    this.tally = surveyDreams(games);
  },
);
Then(
  'どの夢も、勝つ割合が {int} % 以上、{int} % 以下である',
  function (this: PathWorld, low: number, high: number) {
    assert.equal(Object.keys(this.tally).length, lifeCatalog.dreams.length);
    for (const [id, { wins, seats }] of Object.entries(this.tally)) {
      const rate = (100 * wins) / seats;
      assert.ok(rate >= low && rate <= high, `${id}: ${rate}%`);
    }
  },
);

Then(
  '町には {int} のマスと {int} の場所がある',
  function (this: PathWorld, squares: number, places: number) {
    assert.equal(SQUARES, squares);
    assert.equal(ENTRANCES.size, places);
    for (const square of ENTRANCES.values()) {
      assert.ok(neighborsOf(square).length >= 2);
    }
  },
);
