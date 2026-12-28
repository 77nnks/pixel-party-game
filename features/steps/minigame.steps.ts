import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  chooseTopic,
  TOPICS,
  type Topic,
} from '../../src/domain/minigame/topics.ts';

interface MinigameWorld extends World {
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
