import assert from 'node:assert/strict';
import { Given, When, Then, type World } from '@cucumber/cucumber';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { pillarPoints } from '../../src/domain/match/happiness.ts';
import type { LifeRecord } from '../../src/domain/match/match-state.ts';
import {
  countAxes,
  type AxisChoice,
} from '../../src/domain/life-review/axes.ts';
import {
  lifeType,
  reviewLives,
  type LifeReview,
} from '../../src/domain/life-review/life-review.ts';

interface ReviewWorld extends World {
  records: LifeRecord[];
  siblings: string[];
  reviews: readonly LifeReview[];
  votes?: AxisChoice[];
  type: LifeReview['type'];
  types: LifeReview['type'][];
}

function chose(
  sibling: string,
  sceneId: string,
  choiceId: string,
  tone: 'good' | 'soso' = 'good',
) {
  const scene = lifeCatalog.scenes.find((s) => s.id === sceneId);
  const choice = scene?.choices.find((c) => c.id === choiceId);
  const outcome = choice?.aftermaths.find((a) => a.tone === tone);
  assert(scene && choice && outcome);
  const record: LifeRecord = {
    type: 'chose',
    sibling,
    sceneId,
    choiceId,
    milestone: scene.milestone,
    path: choice.label,
    tone,
    text: outcome.text,
    support: choice.claim ? 'used' : 'none',
  };
  return record;
}
Given(
  '{string} は 45 歳で、恩のある {string} の頼みを断った',
  function (this: ReviewWorld, sibling: string, to: string) {
    this.records = [
      chose(sibling, 'cake-5', 'draw'),
      chose(sibling, 'lesson-10', 'swim'),
      chose(sibling, 'club-15', 'band'),
      { type: 'refused', milestone: 45, sibling, to, owed: true },
      chose(sibling, 'reunion-65', 'trip'),
    ];
  },
);
When('{string} の人生を評価する', function (this: ReviewWorld, name: string) {
  this.reviews = reviewLives(this.records, [name]);
});
Then('大事な選択が {int} つ示される', function (this: ReviewWorld, n: number) {
  assert.equal(this.reviews[0]?.highlights.length, n);
});
Then('きょうだいに関わる選択が 1 つ以上含まれる', function (this: ReviewWorld) {
  assert(
    this.reviews[0]?.highlights.some((r) => r.type === 'refused' && r.owed),
  );
});

Given(
  '{string} は「飛び込む」「自分の夢」「気持ち」を多く選んだ',
  function (this: ReviewWorld, name: string) {
    this.records = [
      chose(name, 'club-15', 'band'),
      chose(name, 'travel-22', 'go'),
      chose(name, 'gamble-45', 'advise'),
    ];
  },
);
When('{string} のタイプを出す', function (this: ReviewWorld, name: string) {
  if (this.votes) {
    assert.deepEqual(this.siblings, [name]);
    this.type = lifeType(countAxes(this.votes));
    return;
  }
  const [review] = reviewLives(this.records, [name]);
  assert(review);
  this.type = review.type;
});
Then('その 3 つの組み合わせのタイプになる', function (this: ReviewWorld) {
  assert.equal(this.type.name, '風のり飛行士');
});

Given(
  '{string} と {string} は同じ選択をしたが、その後の偶然で幸せ点が違う',
  function (this: ReviewWorld, a: string, b: string) {
    this.siblings = [a, b];
    this.records = [
      chose(a, 'cake-5', 'draw'),
      chose(b, 'cake-5', 'draw', 'soso'),
    ];
    const outcomes = lifeCatalog.scenes
      .find((s) => s.id === 'cake-5')
      ?.choices.find((c) => c.id === 'draw')?.aftermaths;
    assert(outcomes);
    const points = outcomes.map((o) =>
      Object.values(o.pillars).reduce((sum, x) => sum + pillarPoints(x), 0),
    );
    assert.notEqual(points[0], points[1]);
  },
);
function evaluate(this: ReviewWorld) {
  this.reviews = reviewLives(this.records, this.siblings);
}
When('2 人のタイプを出す', evaluate);
Then('2 人は同じタイプになる', function (this: ReviewWorld) {
  assert.equal(this.reviews.length, 2);
  assert.deepEqual(this.reviews[0]?.type, this.reviews[1]?.type);
});

When('すべてのタイプと評価の言葉を調べる', function (this: ReviewWorld) {
  this.types = [];
  for (const path of ['飛び込む', '見きわめる'] as const)
    for (const value of ['自分の夢', 'まわりの人'] as const)
      for (const decision of ['気持ち', '理屈'] as const)
        this.types.push(lifeType([path, value, decision]));
  assert.equal(new Set(this.types.map((t) => t.name)).size, 8);
});
Then('選び方を責める言葉が含まれていない', function (this: ReviewWorld) {
  for (const t of this.types)
    assert.doesNotMatch(
      t.name + t.description,
      /失格|ダメ|だめ|間違い|自分勝手|冷たい|臆病|無謀|すべき|後悔/,
    );
});
Then('遊びの診断であることが見える', function (this: ReviewWorld) {
  for (const t of this.types) assert.match(t.description, /遊びの診断/);
});

Given(
  '{string} は 5 歳でケーキを描き、65 歳で旅先から送った絵はがきが孫の宝物になった',
  function (this: ReviewWorld, name: string) {
    this.siblings = [name, 'なつ', 'はる'];
    this.records = this.siblings.flatMap((s) => [
      chose(s, 'cake-5', 'draw'),
      chose(s, 'reunion-65', 'trip'),
    ]);
  },
);
When('結果を発表する', evaluate);
Then(
  '{string} に、ケーキの絵と旅の絵はがきをもとにした二つ名が付く',
  function (this: ReviewWorld, name: string) {
    assert.equal(
      this.reviews.find((r) => r.sibling === name)?.nickname,
      'ケーキ絵師の旅はがき',
    );
  },
);
Then('3 人の二つ名はすべて違う', function (this: ReviewWorld) {
  assert.equal(new Set(this.reviews.map((r) => r.nickname)).size, 3);
});

Given(
  '{string} は「飛び込む」と「見きわめる」を 4 回ずつ選んだ',
  function (this: ReviewWorld, s: string) {
    this.records = [
      chose(s, 'cake-5', 'want'),
      chose(s, 'lesson-10', 'swim'),
      chose(s, 'club-15', 'science'),
      chose(s, 'savings-18', 'work'),
      chose(s, 'travel-22', 'stay'),
      chose(s, 'family-shop-30', 'inherit'),
    ];
  },
);
Given(
  /^その軸でいちばん最後に選んだのは「(.+)」である$/,
  function (this: ReviewWorld, last: string) {
    const s = this.records[0]?.sibling;
    assert(s);
    this.records.push(
      ...(last === '飛び込む'
        ? [chose(s, 'gamble-45', 'advise'), chose(s, 'reunion-65', 'trip')]
        : [chose(s, 'town-45', 'lead'), chose(s, 'reunion-65', 'album')]),
    );
  },
);
Then(
  /^道の選び方は「(.+)」になる$/,
  function (this: ReviewWorld, result: string) {
    assert.equal(this.type.id.split('・')[0], result);
  },
);

Given(
  '{string} が自分で選んだ中に、決め方の軸に関わる選択はない',
  function (this: ReviewWorld, name: string) {
    this.siblings = [name];
    this.votes = [{ sceneId: 'lesson-10', choiceId: 'swim', manual: true }];
  },
);
Given('おまかせの選択では「気持ち」が多かった', function (this: ReviewWorld) {
  this.votes?.push(
    { sceneId: 'club-15', choiceId: 'band', manual: false },
    { sceneId: 'travel-22', choiceId: 'go', manual: false },
    { sceneId: 'reunion-65', choiceId: 'album', manual: false },
  );
});
Then('決め方は「気持ち」になる', function (this: ReviewWorld) {
  assert.equal(this.type.id.split('・')[2], '気持ち');
});
