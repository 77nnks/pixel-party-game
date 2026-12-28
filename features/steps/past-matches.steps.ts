import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import {
  addMatch,
  type PastMatch,
  pastMatchOf,
  readMatches,
  removeMatch,
} from '../../src/application/past-matches.ts';
import { resultsOf } from '../../src/application/results.ts';
import { initialAvatar } from '../../src/domain/avatar/index.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { PERSONALITIES } from '../../src/domain/computer/personality.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { act } from '../../src/domain/match/action.ts';
import { startMatch } from '../../src/domain/match/match.ts';
import type {
  LifeRecord,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';

interface PastWorld extends World {
  match: PastMatch;
  records: readonly LifeRecord[];
  siblings: readonly string[];
  /** 端末に残した文字。 */
  device: string;
}

const NAMES = ['あき', 'はる', 'なつ'];

const playWhole = (): PastMatch => {
  const random = seededRandom(3);
  const context = { catalog: lifeCatalog, random };
  const siblings = NAMES.map((name, i) => ({
    id: i === 0 ? 'me' : name,
    name,
  }));
  let state: MatchState = startMatch(
    { lifeLength: 'short', siblings },
    context,
  );
  while (state.phase.kind !== 'finished') {
    siblings.forEach(({ id }, i) => {
      const personality = PERSONALITIES[i] ?? assert.fail();
      const view = viewFor(state, id);
      const action = decide(view, lifeCatalog, personality, random);
      if (action) state = act(state, id, action, context);
    });
  }
  const results = resultsOf(state) ?? assert.fail();
  return pastMatchOf(
    results.map((life) => ({
      ...life,
      avatar: { ...initialAvatar, name: life.name },
    })),
    state.records,
    'me',
  );
};

Given('{int} 人の対戦が終わった', function (this: PastWorld, count: number) {
  assert.equal(count, NAMES.length);
  // 「結果を発表する」は、人生の評価の手順と同じ言葉を使う。
  this.records = [];
  this.siblings = [];
  this.match = playWhole();
});
Then(
  '{int} 人の 5 歳から 65 歳までの選択が、年齢順に並んで見える',
  function (this: PastWorld, count: number) {
    assert.equal(this.match.lives.length, count);
    for (const { story } of this.match.lives) {
      const ages = story.map(({ age }) => age);
      assert.deepEqual([...new Set(ages)], [...MILESTONES]);
      assert.deepEqual(
        ages,
        [...ages].sort((a, b) => a - b),
      );
    }
  },
);

Given(
  '{string} は対戦を最後まで遊んだ',
  function (this: PastWorld, name: string) {
    this.match = playWhole();
    assert.equal(this.match.lives.find(({ isMe }) => isMe)?.avatar.name, name);
    this.device = JSON.stringify(addMatch([], this.match));
  },
);
When('同じ端末でゲームを開き直す', function (this: PastWorld) {
  // 開き直すと、端末に残した文字だけが手がかりになる。
  assert.equal(typeof this.device, 'string');
});
Then('その対戦の年表、順位、タイプを見返せる', function (this: PastWorld) {
  const [match] = readMatches(this.device);
  assert.deepEqual(match, this.match);
  for (const life of match?.lives ?? []) {
    assert.ok(life.story.length > 0 && life.rank > 0 && life.type.name);
  }
});

Given(
  '{string} の端末に前回の記録がある',
  function (this: PastWorld, name: string) {
    this.match = playWhole();
    assert.equal(this.match.lives.find(({ isMe }) => isMe)?.avatar.name, name);
    this.device = JSON.stringify(addMatch([], this.match));
  },
);
When('{string} が記録を消す', function (this: PastWorld, name: string) {
  assert.ok(name);
  this.device = JSON.stringify(removeMatch(readMatches(this.device), 0));
});
Then('その記録は見返せなくなる', function (this: PastWorld) {
  assert.deepEqual(readMatches(this.device), []);
});
