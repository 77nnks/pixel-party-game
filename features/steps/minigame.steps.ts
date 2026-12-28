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
import { stopScore } from '../../src/domain/minigame/scores.ts';

interface MinigameWorld extends World {
  scores: Map<string, number>;
  result: RoundResult;
  replay: Map<string, number>;
  topics?: readonly Topic[];
  played?: string[];
  topic: Topic;
}

Given(
  '{int} 歳の節目に「{word}」と「{word}」がある',
  function (
    this: MinigameWorld,
    age: Milestone,
    first: string,
    second: string,
  ) {
    const topic = TOPICS.find((t) => t.milestone === age && t.name === first);
    assert.ok(topic);
    this.topics = [
      topic,
      {
        milestone: age,
        name: second,
        description: 'ノートを覚えて答える',
        kind: 'memory',
      },
    ];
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
      this.topics,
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
