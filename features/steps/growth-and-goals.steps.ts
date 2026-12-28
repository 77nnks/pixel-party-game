import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { choiceNote, usesSupport } from '../../src/application/choice-note.ts';
import { type LifeResult, resultsOf } from '../../src/application/results.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import {
  LIFE_PILLARS,
  type Choice,
  type LifeGoal,
  type LifeLength,
  type Scene,
} from '../../src/domain/life-catalog/types.ts';
import { choose, startMatch } from '../../src/domain/match/match.ts';
import type {
  MatchState,
  Sibling,
} from '../../src/domain/match/match-state.ts';
import {
  isAvailable,
  pick,
  pickAftermath,
} from '../../src/domain/match/scenes.ts';
import { type MatchView, viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import {
  lastOf,
  personalityOf,
  playMatch,
  thinker,
} from '../../tests/computer-match.ts';
import {
  advanceTo,
  begin,
  catalogOf,
  choice,
  chooseGoals,
  contextOf,
  find,
  fullScenes,
  plainScene,
} from '../../tests/match-fixture.ts';

interface GrowthWorld extends World {
  state: MatchState;
  view: MatchView;
  craft: Record<string, number>;
  option: Choice;
  note: string;
  goodRates: Record<string, number>;
  fewest: number;
  results: readonly LifeResult[];
  levels: Partial<Record<LifeLength, number>>[];
  personality: string;
  counts: Record<string, number>;
  scene: Scene;
  picks: readonly string[];
}

const SIBLINGS = ['あき', 'はる', 'なつ'];
const NO_SKILLS = { study: 0, body: 0, expression: 0, social: 0, craft: 0 };
const withCraft = (craft: number): Pick<Sibling, 'skills'> => ({
  skills: { ...NO_SKILLS, craft },
});

const helpAtBakery = choice('店のパン作りを手伝う', { grows: ['craft'] });
const openShop = choice('自分の店を開く', {
  hints: ['お金が減りそう'],
  helpfulSkill: 'craft',
  aftermaths: [
    { tone: 'good', text: '行列ができた。', pillars: { work: 3 } },
    { tone: 'soso', text: '常連がついた。', pillars: { work: 1 } },
    { tone: 'bad', text: 'お客が来ない。', pillars: { money: -1 } },
  ],
});

// ---- 004 得意 ----

Given(
  '{string} のものづくりは {int} である',
  function (this: GrowthWorld, name: string, craft: number) {
    this.craft = { [name]: craft };
  },
);
When(
  '{string} が「店のパン作りを手伝う」を選ぶ',
  function (this: GrowthWorld, name: string) {
    const bakery = plainScene('朝の厨房', 5, { choices: [helpAtBakery] });
    const context = contextOf(
      catalogOf([
        { ...bakery, family: true },
        ...fullScenes.filter(({ milestone }) => milestone !== 5),
      ]),
    );
    const state = chooseGoals(begin(3, context), context);
    assert.equal(find(state, name).skills.craft, this.craft[name]);
    this.state = SIBLINGS.reduce(
      (next, id) => choose(next, id, helpAtBakery.id, context),
      state,
    );
  },
);
Then(
  '{string} のものづくりは {int} になる',
  function (this: GrowthWorld, name: string, craft: number) {
    assert.equal(find(this.state, name).skills.craft, craft);
  },
);
When(
  'ものづくり {int} が必要な選択肢が届く',
  function (this: GrowthWorld, level: number) {
    this.option = { ...openShop, requires: { skill: 'craft', level } };
  },
);
Then(
  /^その選択肢は (選べる|選べず、足りない得意が見える)$/,
  function (this: GrowthWorld, how: string) {
    const me = withCraft(this.craft['あき'] ?? 0);
    const isOpen = how === '選べる';
    assert.equal(isAvailable(this.option, me as Sibling, 1), isOpen);
    const note = choiceNote(this.option, me, 1);
    assert.equal(note === 'ものづくりが足りない', !isOpen);
  },
);

Given(
  '{string} の得意はすべて 0 で、家の力は残っていない',
  function (this: GrowthWorld, name: string) {
    this.craft = { [name]: 0 };
  },
);
When(
  '{string} にどの場面が届いても',
  function (this: GrowthWorld, name: string) {
    const me = withCraft(this.craft[name] ?? 0) as Sibling;
    this.fewest = Math.min(
      ...lifeCatalog.scenes.map(
        ({ choices }) =>
          choices.filter((option) => isAvailable(option, me, 0)).length,
      ),
    );
  },
);
Then(
  '{string} が選べる選択肢は {int} つ以上ある',
  function (this: GrowthWorld, _name: string, count: number) {
    assert.ok(this.fewest >= count);
  },
);

Given(
  '{string} と {string} が「自分の店を開く」を選べる',
  function (this: GrowthWorld, _a: string, _b: string) {
    this.option = openShop;
  },
);
Given(
  '{string} のものづくりは {int}、{string} のものづくりは {int} である',
  function (
    this: GrowthWorld,
    a: string,
    first: number,
    b: string,
    second: number,
  ) {
    this.craft = { [a]: first, [b]: second };
  },
);
When('2 人が「自分の店を開く」を選ぶ', function (this: GrowthWorld) {
  this.goodRates = Object.fromEntries(
    Object.entries(this.craft).map(([name, craft]) => {
      const random = seededRandom(1);
      const results = Array.from({ length: 1000 }, () =>
        pickAftermath(this.option, withCraft(craft) as Sibling, random),
      );
      return [name, results.filter(({ tone }) => tone === 'good').length];
    }),
  );
});
Then(
  '{string} のほうが、よい結果になる確率が高い',
  function (this: GrowthWorld, name: string) {
    const best = Object.entries(this.goodRates).sort(([, a], [, b]) => b - a);
    assert.equal(best[0]?.[0], name);
    assert.notEqual(best[0]?.[1], best[1]?.[1]);
  },
);

Given(
  '{string} のものづくりは、選択肢に役立つ段階まで育っている',
  function (this: GrowthWorld, name: string) {
    this.craft = { [name]: 1 };
  },
);
When('「自分の店を開く」の説明を読む', function (this: GrowthWorld) {
  this.note = choiceNote(openShop, withCraft(this.craft['あき'] ?? 0), 1);
});
Then(
  '「お金が減りそう」と「ものづくりが得意なので、うまくいきやすい」が見える',
  function (this: GrowthWorld) {
    assert.equal(
      this.note,
      'お金が減りそう・ものづくりが得意なので、うまくいきやすい',
    );
  },
);
Then('成功の確率と、点の数字は見えない', function (this: GrowthWorld) {
  assert.doesNotMatch(this.note, /[0-9０-９%％]/);
  const hints = lifeCatalog.scenes
    .flatMap(({ choices }) => choices)
    .flatMap((each) => each.hints);
  assert.ok(hints.every((hint) => !/[%％点]/.test(hint)));
});

// ---- 012 選ぶ画面に出す言葉 ----

Given(
  '{string} のものづくりは、「自分の店を開く」に足りない',
  function (this: GrowthWorld, name: string) {
    this.craft = { [name]: 0 };
    this.scene = plainScene('店の話', 30, {
      choices: [
        choice('働き続ける'),
        { ...openShop, requires: { skill: 'craft', level: 3 } },
      ],
    });
  },
);
When('「自分の店を開く」がある場面が届く', function (this: GrowthWorld) {
  this.picks = this.scene.choices.map((option) =>
    choiceNote(option, withCraft(this.craft['あき'] ?? 0), 0),
  );
});
Then('選べる選択肢には、起きそうなことが見える', function (this: GrowthWorld) {
  assert.equal(this.picks[0], 'いつもどおり');
});
Then(
  '「自分の店を開く」には、ものづくりが足りないことが見える',
  function (this: GrowthWorld) {
    assert.equal(this.picks[1], 'ものづくりが足りない');
  },
);
When(
  /^(進学の家族|部活動)の場面が届く$/,
  function (this: GrowthWorld, which: string) {
    const id = which === '部活動' ? 'club-15' : 'savings-18';
    this.scene =
      lifeCatalog.scenes.find((scene) => scene.id === id) ?? assert.fail(id);
  },
);
Then(
  /^家の力の残りは (見える|見えない)$/,
  function (this: GrowthWorld, how: string) {
    assert.equal(usesSupport(this.scene), how === '見える');
  },
);

// ---- 007 目標と幸せ点 ----

const newMatch = (seed: number) =>
  startMatch(
    {
      lifeLength: 'short',
      siblings: SIBLINGS.map((name) => ({ id: name, name })),
    },
    { catalog: lifeCatalog, random: seededRandom(seed) },
  );
const goalOf = (id: string | null): LifeGoal =>
  lifeCatalog.goals.find((goal) => goal.id === id) ?? assert.fail(String(id));

When(
  '{string} に人生の目標の候補が 3 つ配られる',
  function (this: GrowthWorld, name: string) {
    this.picks = Array.from({ length: 100 }, (_, seed) =>
      find(newMatch(seed), name).goalCandidates.join(),
    );
  },
);
Then('3 つの目標の中心になる柱は、すべて違う', function (this: GrowthWorld) {
  for (const candidates of this.picks) {
    const pillars = candidates.split(',').map((id) => goalOf(id).pillar);
    assert.equal(new Set(pillars).size, 3);
  }
});

Given(
  '同じ目標が、「短め」と「じっくり」の対戦で配られた',
  function (this: GrowthWorld) {
    this.levels = lifeCatalog.goals.flatMap(({ pillarLevel, skillLevel }) => [
      pillarLevel,
      skillLevel,
    ]);
  },
);
When('目標をかなえる条件を比べる', function (this: GrowthWorld) {
  assert.ok(this.levels.length > 0);
});
Then('「じっくり」のほうが、必要な段階が高い', function (this: GrowthWorld) {
  for (const { short = 0, long = 0 } of this.levels) assert.ok(long > short);
});

const played = lastOf(
  playMatch(
    (['dreamer', 'caring', 'competitive'] as const).map((id, i) =>
      thinker(personalityOf(id), SIBLINGS[i]),
    ),
    3,
  ),
);
When('全員の一生が終わる', function (this: GrowthWorld) {
  this.state ??= played;
  this.results = resultsOf(this.state) ?? assert.fail();
});
Then('全員の、5つの柱の点と目標の点が見える', function (this: GrowthWorld) {
  assert.equal(this.results.length, 3);
  for (const { pillars, goal, total } of this.results) {
    const points = LIFE_PILLARS.map((pillar) => pillars[pillar]);
    assert.equal(points.length, 5);
    assert.equal(
      points.reduce((sum, point) => sum + point, goal),
      total,
    );
  }
});

const POPULAR = '店の前に、毎朝行列ができている。';
Given(
  '{string} は店を開き、人気が出ている',
  function (this: GrowthWorld, name: string) {
    const context = contextOf();
    const state = advanceTo(begin(3, context), 30, context);
    this.state = {
      ...state,
      records: [
        ...state.records,
        {
          type: 'chose',
          sibling: name,
          milestone: 22,
          sceneId: '22歳の場面0',
          choiceId: 'はい',
          path: '店を開く',
          tone: 'good',
          text: POPULAR,
          support: 'none',
        },
      ],
    };
  },
);
When(
  '30 歳の節目で {string} が {string} の様子を見る',
  function (this: GrowthWorld, viewer: string, _name: string) {
    this.view = viewFor(this.state, viewer);
    assert.equal(this.view.age, 30);
  },
);
Then(
  '{string} には、店が人気であることが見える',
  function (this: GrowthWorld, _viewer: string) {
    assert.ok(JSON.stringify(this.view.records).includes(POPULAR));
  },
);
Then(
  '{string} の幸せ点、柱の段階、順位は見えない',
  function (this: GrowthWorld, name: string) {
    const other = this.view.others.find(({ id }) => id === name);
    assert.deepEqual(Object.keys(other ?? {}).sort(), [
      'bond',
      'decided',
      'id',
      'name',
    ]);
    assert.equal(resultsOf(this.state), null);
  },
);

Given(
  '{string} と {string} は、どちらも「自分の店を持つ」を目標に選んだ',
  function (this: GrowthWorld, a: string, b: string) {
    this.state = {
      ...played,
      siblings: played.siblings.map((sibling) => ({
        ...sibling,
        goalId: [a, b].includes(sibling.id) ? 'own-shop' : 'warm-home',
      })),
    };
  },
);
Given('2 人とも目標をかなえた', function (this: GrowthWorld) {
  this.state = {
    ...this.state,
    siblings: this.state.siblings.map((sibling) => ({
      ...sibling,
      pillars: { ...sibling.pillars, work: 7 },
      skills: { ...sibling.skills, craft: 3 },
    })),
  };
});
Then(
  '{string} と {string} に、目標の点が 15 点ずつ加わる',
  function (this: GrowthWorld, a: string, b: string) {
    for (const { id, goal } of this.results) {
      if ([a, b].includes(id)) assert.equal(goal, 15);
    }
  },
);
Then('2 人が同じ目標だったことが、全員に見える', function (this: GrowthWorld) {
  for (const id of SIBLINGS) {
    const { me, others } = viewFor(this.state, id);
    const goals = [me.goalId, ...others.map(({ goalId }) => goalId)];
    assert.equal(goals.filter((goal) => goal === 'own-shop').length, 2);
  }
});

const SHOP = '自分の店を持つ';
Given(
  '{string} は「自分の店を持つ」を目標に選んだ',
  function (this: GrowthWorld, name: string) {
    this.state = begin(3, contextOf());
    this.picks = [name];
  },
);
When(
  '{string} も「自分の店を持つ」を選ぶ',
  function (this: GrowthWorld, name: string) {
    this.picks = [...this.picks, name];
    this.state = {
      ...this.state,
      siblings: this.state.siblings.map((sibling) =>
        this.picks.includes(sibling.id)
          ? { ...sibling, goalId: SHOP }
          : sibling,
      ),
    };
  },
);
Then(
  'どちらにも、目標が重なったことは知らされない',
  function (this: GrowthWorld) {
    for (const id of this.picks) {
      const { others } = viewFor(this.state, id);
      assert.ok(!JSON.stringify(others).includes(SHOP));
    }
  },
);

// ---- 016 コンピューターの選び方 ----

const PERSONALITY_IDS = {
  家族思い: 'caring',
  負けず嫌い: 'competitive',
} as const;
/** 家の力を望む道、ゆずる道、ほかの道が、同じくらいよい場面。 */
const quarrel = plainScene('取り合い', 5, {
  family: true,
  choices: [
    choice('きょうだいと勝負する', {
      claim: { otherwise: choice('あきらめる') },
    }),
    choice('きょうだいにゆずる', { yields: true }),
    choice('ひとりで遊ぶ'),
  ],
});
const quarrelContext = contextOf(
  catalogOf(
    [quarrel, ...fullScenes.filter(({ milestone }) => milestone !== 5)],
    { 5: 1 },
  ),
);
const quarrelView = (goals: Readonly<Record<string, string>> = {}) => {
  const state = chooseGoals(begin(3, quarrelContext), quarrelContext);
  return viewFor(
    {
      ...state,
      siblings: state.siblings.map((sibling) => ({
        ...sibling,
        goalId: goals[sibling.id] ?? sibling.goalId,
      })),
    },
    'はる',
  );
};
const thinkAs = (view: MatchView, id: string, times: number): string[] => {
  const personality = personalityOf(id as 'caring');
  const random = seededRandom(1);
  return Array.from({ length: times }, () => {
    const action = decide(view, quarrelContext.catalog, personality, random);
    return action?.kind === 'choose' ? action.choiceId : assert.fail();
  });
};
Given(
  /^"([^"]*)" の性格は「(家族思い|負けず嫌い)」である$/,
  function (this: GrowthWorld, _name: string, personality: string) {
    this.personality =
      PERSONALITY_IDS[personality as keyof typeof PERSONALITY_IDS];
  },
);
When(
  '同じ場面で {int} 回選ばせる',
  function (this: GrowthWorld, times: number) {
    this.counts = {};
    for (const id of thinkAs(quarrelView(), this.personality, times)) {
      this.counts[id] = (this.counts[id] ?? 0) + 1;
    }
  },
);
Then(
  /^「(きょうだいにゆずる|きょうだいと勝負する)」をいちばん多く選ぶ$/,
  function (this: GrowthWorld, most: string) {
    const [top] = Object.entries(this.counts).sort(([, a], [, b]) => b - a);
    assert.equal(top?.[0], most);
  },
);
Then('ほかの選択も 1 回以上選ぶ', function (this: GrowthWorld) {
  assert.equal(Object.keys(this.counts).length, quarrel.choices.length);
});

Given(
  '{string} の目標だけが違う、2 つの対戦がある',
  function (this: GrowthWorld, name: string) {
    this.picks = [name];
  },
);
When(
  'どちらの対戦でも、同じ偶然で {string} に選ばせる',
  function (this: GrowthWorld, _name: string) {
    const [name = ''] = this.picks;
    this.picks = ['自分の店を持つ', '家族を支え続ける'].map((goalId) =>
      thinkAs(quarrelView({ [name]: goalId }), 'competitive', 100).join(),
    );
  },
);
Then('{string} の選択は同じである', function (this: GrowthWorld, _: string) {
  assert.equal(this.picks[0], this.picks[1]);
});
