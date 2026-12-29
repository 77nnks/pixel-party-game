import { startContest } from '../../src/domain/minigame/contest.ts';
import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  chooseTopic,
  TOPICS,
  type Topic,
} from '../../src/domain/minigame/topics.ts';

import {
  rank,
  finishReplay,
  type RoundResult,
} from '../../src/domain/minigame/ranking.ts';
import {
  LIFE_PILLARS,
  type LifeLength,
} from '../../src/domain/life-catalog/types.ts';
import { reconsider, submitScore } from '../../src/domain/match/match.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { round } from '../../src/ui/minigame/round.ts';
import {
  chooseUnread as choose,
  advanceTo,
  begin,
  catalogOf,
  chooseAll,
  chooseGoals,
  contextOf,
  familyScene,
  find,
  fullScenes,
} from '../../tests/match-fixture.ts';
import { stopScore } from '../../src/domain/minigame/scores.ts';

interface MinigameWorld extends World {
  scores: Map<string, number>;
  result: RoundResult;
  replay: Map<string, number>;
  played?: string[];
  topic: Topic;
}

Given(
  '{int} 歳の節目に遊び方の違う「{word}」と「{word}」がある',
  function (
    this: MinigameWorld,
    age: Milestone,
    first: string,
    second: string,
  ) {
    const available = TOPICS.filter((t) => t.milestone === age);
    const a = available.find((t) => t.name === first);
    const b = available.find((t) => t.name === second);
    assert.ok(a && b);
    assert.notEqual(a.kind, b.kind);
  },
);
Given(
  'この対戦では「{word}」をもう遊んだ',
  function (this: MinigameWorld, name: string) {
    this.played = [name];
  },
);
When(
  /^([0-9]+) 歳の節目で(?:、もう一度)?ミニゲームが始まる$/,
  function (this: MinigameWorld, age: string) {
    this.topic = chooseTopic(
      Number(age) as Milestone,
      this.played ?? [],
      () => 0,
    );
  },
);
Then(
  '題材は {int} 歳のものから選ばれる',
  function (this: MinigameWorld, age: number) {
    assert.equal(this.topic.milestone, age);
  },
);
Then('「{word}」が出る', function (this: MinigameWorld, name: string) {
  assert.equal(this.topic.name, name);
});

Given(
  '{string} の記録は {string} より良い',
  function (this: MinigameWorld, better: string, other: string) {
    this.scores = new Map([
      [better, stopScore(10000, 9900)],
      [other, stopScore(10000, 10200)],
    ]);
  },
);
When(
  '{string} の結果が、{string} より {int} 秒遅れて届く',
  function (this: MinigameWorld, late: string, early: string, delay: number) {
    const arrival = new Map([
      [late, delay],
      [early, 0],
    ]);
    const ordered = [...this.scores].sort(
      ([a], [b]) => (arrival.get(a) ?? 0) - (arrival.get(b) ?? 0),
    );
    this.result = rank(new Map(ordered));
    assert.deepEqual(this.result, rank(this.scores));
  },
);
Then(
  '{string} が {int} 位である',
  function (this: MinigameWorld, id: string, place: number) {
    assert.equal(this.result.kind, 'final');
    assert.equal(this.result.ranking[place - 1], id);
  },
);

function tie(this: MinigameWorld, a: string, b: string) {
  this.scores = new Map([
    [a, stopScore(10, 9)],
    [b, stopScore(10, 11)],
  ]);
  this.result = rank(this.scores);
}
When('{string} と {string} の記録が同じである', tie);
Then('もう 1 回だけミニゲームを行う', function (this: MinigameWorld) {
  assert.deepEqual(this.result, {
    kind: 'replay',
    groups: [[...this.scores.keys()].sort()],
  });
});
Given(
  '{string} と {string} の記録が同じで、もう 1 回行った',
  function (this: MinigameWorld, a: string, b: string) {
    tie.call(this, a, b);
    assert.equal(this.result.kind, 'replay');
  },
);
When('2 回目の記録も同じである', function (this: MinigameWorld) {
  assert.equal(this.result.kind, 'replay');
  this.replay = new Map(
    this.result.groups.flat().map((id) => [id, stopScore(10, 10)]),
  );
});
Then('3 回目は行わず、順位が偶然で決まる', function (this: MinigameWorld) {
  const first = finishReplay(this.scores, this.replay, () => 0);
  const second = finishReplay(this.scores, this.replay, () => 0.99);
  assert.deepEqual([...first].sort(), [...this.scores.keys()].sort());
  assert.deepEqual(second, [...first].reverse());
});

interface ContestWorld extends MinigameWorld {
  state: MatchState;
  before: MatchState;
  milliseconds: number;
}

const catalog = catalogOf([familyScene(18), ...fullScenes]);
const context = contextOf(catalog);

Given(
  '{string} と {string} が「勝負する」を選び、{string} はゆずった',
  function (this: ContestWorld, a: string, b: string, yielder: string) {
    let state = advanceTo(begin(3, context), 18, context);
    for (const id of [a, b, yielder]) {
      state = choose(state, id, '進学', context);
    }
    for (const id of [a, b]) state = reconsider(state, id, 'compete', context);
    this.before = state;
    this.state = reconsider(state, yielder, 'yield', context);
  },
);
When('決着が始まる', function (this: ContestWorld) {
  assert.equal(this.before.phase.kind, 'reconsidering');
  assert.equal(this.state.phase.kind, 'showdown');
});
Then(
  '{string} と {string} だけが参加する',
  function (this: ContestWorld, a: string, b: string) {
    const players = this.state.siblings
      .map(({ id }) => id)
      .filter((id) => viewFor(this.state, id).task.kind === 'playMinigame');
    assert.deepEqual(players, [a, b]);
  },
);

const LENGTHS: Readonly<Record<string, LifeLength>> = {
  短め: 'short',
  ふつう: 'normal',
  じっくり: 'long',
};
When(
  /^「(短め|ふつう|じっくり)」の対戦を終える$/,
  function (this: ContestWorld, length: string) {
    const lifeLength = LENGTHS[length] ?? 'short';
    let state = chooseGoals({ ...begin(3, context), lifeLength }, context);
    while (state.phase.kind !== 'finished') {
      state = chooseAll(state, {}, context);
    }
    this.state = state;
  },
);
Then(
  '全員が参加する家族の行事が {int} 回あった',
  function (this: ContestWorld, count: number) {
    const events = this.state.records.filter(
      (each) => each.type === 'contested' && each.occasion === 'family',
    );
    assert.equal(events.length, count);
    for (const event of events) {
      assert.ok(event.type === 'contested');
      assert.equal(event.ranking.length, this.state.siblings.length);
    }
  },
);

When(
  '{int} 人でミニゲームを行う',
  function (this: ContestWorld, count: number) {
    assert.ok(count <= 4);
    // 全員が同時に遊ぶので、いちばん長くかかる人の時間になる。何も押さない人で測る。
    const playOnce = (topic: Topic, from: number) => {
      const game = round(topic, () => 0, from);
      let now = from;
      while (game.update(now).score === undefined) now += 100;
      return now;
    };
    this.milliseconds = Math.max(
      ...TOPICS.map((topic) => playOnce(topic, playOnce(topic, 0))),
    );
  },
);
Then(
  '説明から順位が出るまで {int} 秒以内に終わる',
  function (this: ContestWorld, seconds: number) {
    assert.ok(this.milliseconds <= seconds * 1000);
  },
);

When(
  '家族の行事で {string} が最下位になる',
  function (this: ContestWorld, last: string) {
    let state = chooseGoals(begin(3, context), context);
    while (state.phase.kind !== 'familyEvent') {
      const { phase } = state;
      assert.ok(phase.kind === 'choosing');
      const id = Object.keys(phase.scenes).find(
        (key) => !(key in phase.choices),
      );
      state = choose(state, id ?? '', 'はい', context);
    }
    this.before = state;
    for (const { id } of state.siblings) {
      const score = id === last ? -900 : -id.charCodeAt(0) / 1000;
      state = submitScore(state, id, score, context);
    }
    this.state = state;
  },
);
Then(
  '{string} の柱はどれも下がらない',
  function (this: ContestWorld, name: string) {
    const before = find(this.before, name).pillars;
    const after = find(this.state, name).pillars;
    for (const pillar of LIFE_PILLARS) {
      assert.ok(after[pillar] >= before[pillar]);
    }
    const winner = this.state.records.at(-1);
    assert.ok(winner?.type === 'contested' && winner.sibling !== name);
    const { siblings } = find(this.before, winner.sibling).pillars;
    assert.ok(find(this.state, winner.sibling).pillars.siblings > siblings);
  },
);

When(
  '運動会で2人とも100ミリ秒ずれ、再挑戦で「あき」は80ミリ秒、「はる」は30ミリ秒ずれる',
  function (this: ContestWorld) {
    this.state = {
      ...begin(2, context),
      milestoneIndex: 1,
      phase: {
        kind: 'familyEvent',
        contest: startContest('運動会', ['あき', 'はる']),
      },
    };
    for (const [id, score] of [
      ['あき', -100],
      ['はる', -100],
      ['あき', -80],
      ['はる', -30],
    ] as const)
      this.state = submitScore(this.state, id, score, context);
  },
);
Then(
  '1位の「はる」と2位の「あき」に初回と再挑戦の記録が残る',
  function (this: ContestWorld) {
    const result = this.state.records.find((r) => r.type === 'contested');
    assert.deepEqual(result?.ranking, [
      { id: 'はる', score: -100, replayScore: -30 },
      { id: 'あき', score: -100, replayScore: -80 },
    ]);
  },
);
