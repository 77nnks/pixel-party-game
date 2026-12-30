import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { describeRecord } from '../../src/application/describe-record.ts';
import { resultsOf } from '../../src/application/results.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { LifeLength } from '../../src/domain/life-catalog/types.ts';
import { reviewLives } from '../../src/domain/life-review/life-review.ts';
import {
  type Corner,
  livingRoomAt,
  type Memento,
} from '../../src/domain/living-room/living-room.ts';
import { askForHelp, lastMatchOf } from '../../src/domain/match/match.ts';
import type {
  LifeRecord,
  MatchContext,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import { findChoice, findScene } from '../../src/domain/match/scenes.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { MILESTONES, type SiblingId } from '../../src/domain/shared/types.ts';
import {
  lastOf,
  personalityOf,
  planner,
  type Player,
  playMatch,
  thinker,
  wanderer,
} from '../../tests/computer-match.ts';
import {
  advanceTo,
  begin,
  chooseAll,
  choosePaths,
  find,
} from '../../tests/match-fixture.ts';

interface LifeWorld extends World {
  context: MatchContext;
  state: MatchState;
  before: MatchState;
  records: LifeRecord[];
  siblings: SiblingId[];
  memento: Memento;
  other: MatchState;
  length: LifeLength;
  games: MatchState[];
  rate: number;
  rates: Record<string, number>;
  counts: number[];
}

const SIBLINGS = ['あき', 'はる', 'なつ'];
const PERSONAS = ['dreamer', 'caring', 'competitive', 'easygoing'] as const;
/** 性格の違う3人が、いつもの名前で遊ぶ。 */
const family = (from = 0): Player[] =>
  SIBLINGS.map((id, i) =>
    thinker(
      personalityOf(PERSONAS[(from + i) % PERSONAS.length] ?? 'dreamer'),
      id,
    ),
  );
const LENGTHS: Readonly<Record<string, LifeLength>> = {
  短め: 'short',
  ふつう: 'normal',
  じっくり: 'long',
};
type Chose = Extract<LifeRecord, { type: 'chose' }>;
const choicesIn = ({ records }: MatchState): Chose[] =>
  records.filter((record) => record.type === 'chose');

const chose = (
  sibling: SiblingId,
  sceneId: string,
  choiceId: string,
): LifeRecord => {
  const { milestone, choices } = findScene(lifeCatalog, sceneId);
  const choice = findChoice({ choices } as never, choiceId);
  return {
    type: 'chose',
    sibling,
    milestone,
    sceneId,
    choiceId,
    path: choice.label,
    tone: 'soso',
    text: choice.aftermaths[0]?.text ?? '',
    support: 'none',
  };
};

// ---- 通しで見る一生 ----

Given(
  '{string}、{string}、{string} が「短め」の対戦を始めた',
  function (this: LifeWorld, a: string, b: string, c: string) {
    const names = [a, b, c];
    this.state = begin(3, this.context);
    assert.deepEqual(
      this.state.siblings.map(({ id }) => id),
      names,
    );
  },
);
Given('全員が、学びの道を選んだ', function (this: LifeWorld) {
  this.state = choosePaths(this.state, this.context);
  const { me, others } = viewFor(this.state, 'はる');
  for (const { path } of [me, ...others]) assert.equal(path?.skill, 'study');
});
Given(
  '18 歳の節目で、家の貯金で進学できるのは 1 人分である',
  function (this: LifeWorld) {
    this.state = advanceTo(this.state, 18, this.context);
    assert.equal(this.state.support, 1);
  },
);
Given(
  '{string} と {string} が進学を望んだ',
  function (this: LifeWorld, a: string, b: string) {
    this.state = chooseAll(
      this.state,
      { [a]: '進学', [b]: '進学' },
      this.context,
    );
  },
);
Then(
  '全員の画面で、{string} の次に {string} の結果が見える',
  function (this: LifeWorld, giver: string, receiver: string) {
    for (const { id } of this.state.siblings) {
      const order = choicesIn({
        ...this.state,
        records: viewFor(this.state, id).records.filter(
          ({ milestone }) => milestone === 18,
        ),
      }).map(({ sibling }) => sibling);
      assert.equal(order.indexOf(receiver), order.indexOf(giver) + 1);
    }
  },
);

const giveUp = (world: LifeWorld, receiver: string, giver: string) => {
  world.state = chooseAll(
    advanceTo(world.state, 18, world.context),
    { [receiver]: '進学', [giver]: 'ゆずる' },
    world.context,
  );
};
Given(
  '{string} は 18 歳で {string} に貯金をゆずってもらった',
  function (this: LifeWorld, receiver: string, giver: string) {
    giveUp(this, receiver, giver);
  },
);
When(
  '45 歳の節目で {string} の店が苦しくなり、{string} が {string} に頼む',
  function (this: LifeWorld, name: string, from: string, to: string) {
    assert.equal(name, from);
    this.state = chooseAll(
      advanceTo(this.state, 45, this.context),
      { [from]: '困る' },
      this.context,
    );
    this.before = this.state;
    this.state = askForHelp(this.state, from, to, this.context);
  },
);
const nameOf = (id: SiblingId) => id;
Then(
  '{string} の記録に、18 歳の恩を 45 歳で返したことが残る',
  function (this: LifeWorld, name: string) {
    const record = this.state.records.find(({ type }) => type === 'helped');
    assert.ok(record?.type === 'helped');
    assert.equal(record.sibling, name);
    assert.equal(record.milestone, 45);
    assert.match(describeRecord(record, nameOf), /昔の恩を返した/);
  },
);

/** 本物の場面で最後まで遊び、確かめたいことだけを差し替える。 */
const finishedMatch = (): MatchState => lastOf(playMatch(family(), 3));
Given(
  '{string} は店を持ち、夢をかなえた',
  function (this: LifeWorld, name: string) {
    const played = finishedMatch();
    this.state = {
      ...played,
      siblings: played.siblings.map((sibling) =>
        sibling.id === name
          ? {
              ...sibling,
              path: {
                skill: 'craft',
                dream: 'own-shop',
                stage: 4,
                encores: 0,
              } as const,
            }
          : sibling,
      ),
    };
  },
);
Given(
  '{string} は {string} に恩を返した',
  function (this: LifeWorld, from: string, to: string) {
    const helped: LifeRecord = {
      type: 'helped',
      sibling: from,
      to,
      milestone: 45,
      owed: true,
    };
    // ほかの人を助けたことが、先に選ばれないようにする。
    const records = this.state.records.filter(({ type }) => type !== 'helped');
    const at = records.findIndex(({ milestone }) => milestone > 45);
    this.state = { ...this.state, records: records.toSpliced(at, 0, helped) };
  },
);
When('全員が 65 歳の節目を終える', function (this: LifeWorld) {
  assert.equal(this.state.phase.kind, 'finished');
});
Then(
  '{string} の夢が全員に見え、夢の点の 15 点が加わる',
  function (this: LifeWorld, name: string) {
    for (const { id } of this.state.siblings) {
      const { me, others } = viewFor(this.state, id);
      const seen =
        id === name ? me : others.find((sibling) => sibling.id === name);
      assert.equal(seen?.path?.dream, 'own-shop');
    }
    const result = resultsOf(this.state)?.find(({ id }) => id === name);
    assert.equal(result?.dream, 15);
  },
);
Then(
  '{int} 人の一生が、年齢順に並んで見える',
  function (this: LifeWorld, count: number) {
    const lives = this.state.siblings.map(({ id }) =>
      this.state.records
        .filter(({ sibling }) => sibling === id)
        .map(({ milestone }) => milestone),
    );
    assert.equal(lives.length, count);
    for (const ages of lives) {
      assert.deepEqual(
        ages,
        ages.toSorted((a, b) => a - b),
      );
      assert.deepEqual([...new Set(ages)], [...MILESTONES]);
    }
  },
);
Then(
  '{string} の人生の評価に、{string} を助けたことが含まれる',
  function (this: LifeWorld, name: string, to: string) {
    const [review] = reviewLives(this.state.records, [name]);
    assert.ok(
      review?.highlights.some(
        (record) => record.type === 'helped' && record.to === to,
      ),
    );
  },
);

// ---- 004 場面と得意と思い出 ----

/** 最後まで遊んだ対戦の中から、条件に合うものを探す。 */
const findMatch = (
  isWanted: (state: MatchState) => boolean,
  length: LifeLength = 'short',
): MatchState[] => {
  for (let seed = 0; seed < 300; seed += 1) {
    const states = playMatch(family(seed), seed, length);
    if (isWanted(lastOf(states))) return states;
  }
  assert.fail('条件に合う対戦がない');
};
const tookHome = (name: string) => (state: MatchState) =>
  find(state, name).memories.includes('dog');

Given(
  '{string} は 10 歳で迷い犬を連れて帰った思い出を持つ',
  function (this: LifeWorld, name: string) {
    for (let seed = 0; seed < 300; seed += 1) {
      this.games = playMatch(family(seed), seed, 'normal');
      this.state = lastOf(this.games);
      if (tookHome(name)(this.state)) return;
    }
    assert.fail('条件に合う対戦がない');
  },
);
Given('15 歳に、その思い出に続く場面がある', function (this: LifeWorld) {
  assert.ok(
    lifeCatalog.scenes.some(
      ({ milestone, followsMemory }) =>
        milestone === 15 && followsMemory === 'dog',
    ),
  );
});
Then(
  '{string} の 15 歳の番には、いつも迷い犬の続きのマスが、印つきで出ている',
  function (this: LifeWorld, name: string) {
    let isMet = false;
    let count = 0;
    for (const { phase, milestoneIndex, records } of this.games) {
      isMet ||= records.some(
        (record) =>
          record.type === 'chose' &&
          record.sibling === name &&
          findScene(lifeCatalog, record.sceneId).followsMemory === 'dog',
      );
      const isTurn =
        phase.kind === 'choosingSpot' &&
        phase.sibling === name &&
        MILESTONES[milestoneIndex] === 15;
      if (!isTurn || isMet) continue;
      count += 1;
      const story = phase.spots.find(
        ({ sceneId }) =>
          sceneId !== undefined &&
          findScene(lifeCatalog, sceneId).followsMemory === 'dog',
      );
      assert.equal(story?.follows, true);
    }
    assert.ok(count > 0);
  },
);

Given(
  /^"([^"]*)" は 5 歳で、ケーキを "([^"]*)" にあげた$/,
  function (this: LifeWorld, giver: string, receiver: string) {
    this.siblings = [giver, receiver];
  },
);
When('全員が一生を終える', function (this: LifeWorld) {
  const [giver = '', receiver = ''] = this.siblings;
  this.games = findMatch(
    (state) =>
      choicesIn(state).some(
        ({ sceneId, choiceId, sibling }) =>
          sceneId === 'cake-5' && choiceId === 'give' && sibling === giver,
      ) &&
      choicesIn(state).some(
        ({ sceneId, support, sibling }) =>
          sceneId === 'cake-5' && support === 'used' && sibling === receiver,
      ),
    this.length,
  );
  this.state = lastOf(this.games);
});
Then(
  '{string} には、ケーキの思い出に続く場面が 1 回以上届いている',
  function (this: LifeWorld, name: string) {
    // どの目が出ても行けるところに出る。行くかどうかは、自分で決める。
    const offered = this.games.flatMap(({ phase }) =>
      phase.kind === 'choosingSpot' && phase.sibling === name
        ? phase.spots
        : [],
    );
    assert.ok(
      offered.some(
        ({ calls, sceneId }) =>
          calls &&
          findScene(lifeCatalog, sceneId ?? '').followsMemory === 'cake-gave',
      ),
    );
  },
);

// ---- 013 実家の居間 ----

const roomOf = (world: LifeWorld, age: number): Corner[] =>
  livingRoomAt(world.siblings, world.records, age, lifeCatalog);
const cornerOf = (world: LifeWorld, owner: string, age = 66): Corner =>
  roomOf(world, age).find((corner) => corner.owner === owner) ??
  assert.fail(owner);

When('対戦が始まり、5 歳の居間が見える', function (this: LifeWorld) {
  this.siblings = SIBLINGS;
  this.records = [];
});
Then('居間に思い出の品はない', function (this: LifeWorld) {
  for (const { shelf, box } of roomOf(this, 5)) {
    assert.deepEqual([...shelf, ...box], []);
  }
});

const DOG_SCENE = lifeCatalog.scenes.find(({ choices }) =>
  choices.some(({ memory }) => memory === 'dog'),
);
Given(
  '{string} は 10 歳で、迷い犬を連れて帰った',
  function (this: LifeWorld, name: string) {
    this.siblings = SIBLINGS;
    this.records = [chose(name, DOG_SCENE?.id ?? '', 'home')];
    assert.deepEqual(cornerOf(this, name, 10).shelf, []);
  },
);
When(
  /^"(なつ)" が (18|45) 歳になる$/,
  function (this: LifeWorld, name: string, years: string) {
    const [memento] = cornerOf(this, name, Number(years)).shelf;
    assert.ok(memento);
    this.memento = memento;
  },
);
Then('居間に「迷い犬の首輪」がある', function (this: LifeWorld) {
  assert.equal(this.memento.name, '迷い犬の首輪');
});

Given(
  '居間に {string} の英語の絵本がある',
  function (this: LifeWorld, name: string) {
    this.siblings = SIBLINGS;
    this.records = [chose(name, 'lesson-10', 'cram')];
  },
);
When(/^"[^"]*" が絵本を押す$/, function (this: LifeWorld) {
  const memento = roomOf(this, 15)
    .flatMap(({ shelf }) => shelf)
    .find(({ name }) => name === '英語の絵本');
  assert.ok(memento);
  this.memento = memento;
});
Then(
  '{string} の {int} 歳の思い出であることが見える',
  function (this: LifeWorld, name: string, age: number) {
    assert.equal(this.memento.owner, name);
    assert.equal(this.memento.milestone, age);
    assert.ok(this.memento.path && this.memento.text);
  },
);

/** 品が残る選択を、若い順に並べる。 */
const KEEPING = MILESTONES.flatMap((milestone) =>
  lifeCatalog.scenes
    .filter((scene) => scene.milestone === milestone)
    .flatMap((scene) => {
      const choice = scene.choices.find(({ keepsake }) => keepsake);
      return choice ? [[scene.id, choice.id] as const] : [];
    })
    .slice(0, 1),
);
const keep = (name: string, count: number) =>
  KEEPING.slice(0, count).map((ids) => chose(name, ...ids));
Given(
  '{string} の品が居間に 5 つある',
  function (this: LifeWorld, name: string) {
    this.siblings = SIBLINGS;
    this.records = keep(name, 5);
    assert.equal(cornerOf(this, name).shelf.length, 5);
    this.memento = cornerOf(this, name).shelf[0] ?? assert.fail();
  },
);
When(
  '{string} の 6 つ目の品が増える',
  function (this: LifeWorld, name: string) {
    this.records = keep(name, 6);
  },
);
Then('いちばん古い品が思い出の箱に入る', function (this: LifeWorld) {
  const { shelf, box } = cornerOf(this, 'あき');
  assert.equal(shelf.length, 5);
  assert.deepEqual(box, [this.memento]);
});
Then('思い出の箱を押すと、その品が見える', function (this: LifeWorld) {
  assert.ok(cornerOf(this, 'あき').box[0]?.name);
});

Given(
  '{string}、{string}、{string} に、残る品がある',
  function (this: LifeWorld, a: string, b: string, c: string) {
    const names = [a, b, c];
    this.siblings = names;
    this.records = this.siblings.flatMap((name, i) => keep(name, i + 1));
  },
);
When('対戦が終わる', function (this: LifeWorld) {
  assert.equal(this.siblings.length, 3);
});
Then(
  '{string}、{string}、{string} の品がある居間が見える',
  function (this: LifeWorld, a: string, b: string, c: string) {
    const names = [a, b, c];
    assert.deepEqual(
      names.map((name) => cornerOf(this, name).shelf.length),
      [1, 2, 3],
    );
  },
);

Given(
  '{string} と {string} は柱も得意も進路も同じで、品の数だけが違う',
  function (this: LifeWorld, a: string, b: string) {
    const played = finishedMatch();
    const { path, pillars, skills } = find(played, a);
    this.siblings = [a, b];
    this.state = {
      ...played,
      siblings: played.siblings
        .filter(({ id }) => this.siblings.includes(id))
        .map((sibling) => ({ ...sibling, path, pillars, skills })),
      records: [...keep(a, 4), ...keep(b, 1)],
    };
  },
);
When('結果の順位を出す', function (this: LifeWorld) {
  assert.ok(resultsOf(this.state));
});
Then('2 人は同じ順位になる', function (this: LifeWorld) {
  assert.deepEqual(
    resultsOf(this.state)?.map(({ rank }) => rank),
    [1, 1],
  );
});

// ---- 011 何度も遊べる内容 ----

Given('家族が 6 種類以上ある', function (this: LifeWorld) {
  assert.ok(lifeCatalog.families.length >= 6);
});
Given('直前の対戦はパン屋の家族だった', function (this: LifeWorld) {
  this.state = lastOf(findMatch(({ familyId }) => familyId === 'bakery'));
});
When('新しい対戦が始まる', function (this: LifeWorld) {
  this.games = Array.from({ length: 100 }, (_, seed) =>
    lastOf(playMatch(family(), seed, 'short', lastMatchOf(this.state))),
  );
});
Then('パン屋以外の家族に生まれる', function (this: LifeWorld) {
  const born = new Set(this.games.map(({ familyId }) => familyId));
  assert.ok(!born.has('bakery'));
  assert.equal(born.size, lifeCatalog.families.length - 1);
});

Given('どの節目にも場面が 12 以上ある', function (this: LifeWorld) {
  for (const milestone of MILESTONES) {
    const scenes = lifeCatalog.scenes.filter(
      (scene) => scene.milestone === milestone,
    );
    assert.ok(scenes.length >= 12, `${milestone}歳`);
  }
});
When('{int} 人で最後まで遊ぶ', function (this: LifeWorld, count: number) {
  assert.equal(count, SIBLINGS.length);
  this.games = Array.from({ length: 50 }, (_, seed) =>
    lastOf(playMatch(family(seed), seed)),
  );
});
Then(
  '家族の場面を除いて、同じ場面が 2 人に届いていない',
  function (this: LifeWorld) {
    for (const game of this.games) {
      const own = choicesIn(game)
        .map(({ sceneId }) => sceneId)
        .filter((id) => !findScene(lifeCatalog, id).family);
      assert.equal(new Set(own).size, own.length);
    }
  },
);

When('すべての場面の選択肢を調べる', function (this: LifeWorld) {
  this.counts = lifeCatalog.scenes
    .flatMap(({ choices }) => choices)
    .flatMap((choice) => [
      choice.aftermaths.length,
      ...(choice.claim ? [choice.claim.otherwise.aftermaths.length] : []),
    ]);
});
Then(
  'どの選択肢にも、その後に起きることの候補が 3 つ以上ある',
  function (this: LifeWorld) {
    assert.ok(Math.min(...this.counts) >= 3);
  },
);

Given('前回の対戦で、10 歳の場面を 3 つ見ている', function (this: LifeWorld) {
  const scenes = lifeCatalog.scenes.filter(({ milestone }) => milestone === 10);
  const seen = [
    ...scenes.filter((scene) => scene.family).slice(0, 1),
    ...scenes.filter((scene) => !scene.family).slice(0, 2),
  ].map(({ id }) => id);
  assert.equal(seen.length, 3);
  this.siblings = seen;
});
When('次の対戦で 10 歳の節目を迎える', function (this: LifeWorld) {
  const previous = { familyId: 'bakery', scenes: this.siblings };
  this.games = Array.from({ length: 100 }, (_, seed) =>
    playMatch(family(), seed, 'normal', previous),
  )
    .flat()
    .filter(({ milestoneIndex }) => milestoneIndex === MILESTONES.indexOf(10));
});
Then(
  'その 3 つより先に、同じ場所の見ていない場面が届く',
  function (this: LifeWorld) {
    const isSeen = (id: string) => this.siblings.includes(id);
    let count = 0;
    for (const { phase, dealtScenes } of this.games) {
      if (phase.kind !== 'choosingSpot') continue;
      for (const { sceneId, kind } of phase.spots) {
        if (sceneId === undefined || kind === 'family') continue;
        count += 1;
        if (!isSeen(sceneId)) continue;
        const { place, milestone } = findScene(lifeCatalog, sceneId);
        const left = lifeCatalog.scenes.filter(
          (scene) =>
            scene.milestone === milestone &&
            scene.place === place &&
            !scene.family &&
            !scene.followsMemory &&
            !dealtScenes.includes(scene.id) &&
            !phase.spots.some((spot) => spot.sceneId === scene.id),
        );
        assert.ok(left.every(({ id }) => isSeen(id)));
      }
    }
    assert.ok(count > 0);
  },
);

/** 選び方がきょうだいの柱を動かすか、家の力や品を分け合う場面。 */
const touchesSiblings = (sceneId: string): boolean => {
  const { family: shared, choices } = findScene(lifeCatalog, sceneId);
  return (
    shared === true ||
    choices.some(
      (choice) =>
        choice.claim !== undefined ||
        choice.yields === true ||
        choice.aftermaths.some(({ pillars }) => pillars.siblings),
    )
  );
};
When(
  /^「(短め|ふつう|じっくり)」の長さで最後まで遊ぶ$/,
  function (this: LifeWorld, length: string) {
    this.games = Array.from({ length: 50 }, (_, seed) =>
      lastOf(playMatch(family(seed), seed, LENGTHS[length])),
    );
  },
);
Then(
  '連続する 2 つの節目の {int} % 以上で、きょうだいの人生に響く場面か、マスで会うことが起きている',
  function (this: LifeWorld, percent: number) {
    let all = 0;
    let linked = 0;
    for (const { siblings, records } of this.games) {
      for (const { id } of siblings) {
        const ages = records.flatMap((record) => {
          const { type, sibling, milestone } = record;
          const isMine = sibling === id;
          const isLinked =
            type === 'chose'
              ? isMine && touchesSiblings(record.sceneId)
              : type === 'landed' &&
                (isMine ? record.met.length > 0 : record.met.includes(id));
          return isLinked ? [milestone] : [];
        });
        MILESTONES.slice(1).forEach((age, i) => {
          all += 1;
          if (ages.some((each) => each === age || each === MILESTONES[i]))
            linked += 1;
        });
      }
    }
    assert.ok((linked / all) * 100 >= percent, `${linked}/${all}`);
  },
);

const SLOW = { timeout: 60_000 };
const pillarTotal = (state: MatchState, id: SiblingId) =>
  Object.values(find(state, id).pillars).reduce((sum, level) => sum + level, 0);

/** 45歳を終えた時点の最下位が、最後に1位になった割合と、性格ごとの勝つ割合を調べる。 */
const surveyed = new Map<number, Pick<LifeWorld, 'rate' | 'rates'>>();
const survey = (count: number) => {
  const known = surveyed.get(count);
  if (known) return known;
  const wins: Record<string, number> = {};
  const seats: Record<string, number> = {};
  let comebacks = 0;
  let behind = 0;
  for (let seed = 0; seed < count; seed += 1) {
    const players = PERSONAS.filter((_, i) => i !== seed % 4).map((id) =>
      thinker(personalityOf(id)),
    );
    const states = playMatch(players, seed);
    const results = resultsOf(lastOf(states)) ?? [];
    const tops = results.filter(({ rank }) => rank === 1);
    for (const { id } of results) seats[id] = (seats[id] ?? 0) + 1;
    for (const { id } of tops) wins[id] = (wins[id] ?? 0) + 1 / tops.length;
    const at65 = states.find(
      ({ milestoneIndex }) => MILESTONES[milestoneIndex] === 65,
    );
    assert.ok(at65);
    const totals = players.map(({ id }) => pillarTotal(at65, id));
    const least = Math.min(...totals);
    if (totals.filter((total) => total === least).length > 1) continue;
    behind += 1;
    const last = players[totals.indexOf(least)];
    if (tops.some(({ id }) => id === last?.id)) comebacks += 1;
  }
  const found = {
    rate: comebacks / behind,
    rates: Object.fromEntries(
      PERSONAS.map((id) => [id, (wins[id] ?? 0) / (seats[id] ?? 1)]),
    ),
  };
  surveyed.set(count, found);
  return found;
};
When(
  'コンピューターどうしで「短め」の 3 人の対戦を {int} 回行う',
  SLOW,
  function (this: LifeWorld, count: number) {
    this.rate = survey(count).rate;
  },
);
Then(
  '45 歳の節目の後に最下位だった人が、{int} % 以上の対戦で 1 位になる',
  function (this: LifeWorld, percent: number) {
    assert.ok(this.rate >= percent / 100, `${this.rate * 100}%`);
  },
);

When(
  '考えて選ぶ人と無作為に選ぶ人で {int} 回対戦する',
  SLOW,
  function (this: LifeWorld, count: number) {
    let wins = 0;
    for (let seed = 0; seed < count; seed += 1) {
      const pair = [planner(), wanderer()];
      const players = seed % 2 === 0 ? pair : pair.reverse();
      const tops = (resultsOf(lastOf(playMatch(players, seed))) ?? []).filter(
        ({ rank }) => rank === 1,
      );
      if (tops.some(({ id }) => id === planner().id)) wins += 1 / tops.length;
    }
    this.rate = wins / count;
  },
);
Then(
  '考えて選ぶ人が勝つ割合は {int} % 以上、{int} % 以下である',
  function (this: LifeWorld, from: number, to: number) {
    assert.ok(
      this.rate >= from / 100 && this.rate <= to / 100,
      `${this.rate * 100}%`,
    );
  },
);

When(
  '作戦の組み合わせを変えて、「短め」の 3 人の対戦を {int} 回行う',
  SLOW,
  function (this: LifeWorld, count: number) {
    this.rates = survey(count).rates;
  },
);
Then(
  'どの作戦も、勝つ割合が {int} % を超えない',
  function (this: LifeWorld, percent: number) {
    assert.deepEqual(Object.keys(this.rates).length, PERSONAS.length);
    for (const [id, rate] of Object.entries(this.rates)) {
      assert.ok(rate <= percent / 100, `${id}: ${rate * 100}%`);
    }
  },
);
