import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { Character } from '../../src/domain/life-catalog/types.ts';
import {
  cheerLove,
  HEARTBREAK,
  love,
  loveProspect,
} from '../../src/domain/match/match.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  answerConfessions,
  type Bond,
  compatibility,
  encounter,
  knownValue,
  type LoveChoice,
  loveOptions,
  prospectOf,
  ROMANCE,
} from '../../src/domain/romance/bond.ts';
import type { Milestone, SiblingId } from '../../src/domain/shared/types.ts';
import { begin, contextOf, find } from '../../tests/match-fixture.ts';

interface LoveWorld extends World {
  state: MatchState;
  before: MatchState;
  age: Milestone;
  met: Readonly<Record<string, Character>>;
  prospects: Readonly<Record<string, number>>;
  prospect: number;
  matches: readonly number[];
  chosen: SiblingId | null;
  bond: Bond;
}

const RUKA = 'ruka';
const always = contextOf(lifeCatalog, () => 0);
const never = contextOf(lifeCatalog, () => 0.99);

/** 指定した年齢の恋の場面。bondsにない人には、別の相手がいる。 */
const romanceAt = (
  age: Milestone,
  bonds: Readonly<Record<SiblingId, Partial<Bond>>>,
): MatchState => {
  const others = ['shiori', 'iroha', 'takumi'];
  const state = begin(3, always);
  const milestoneIndex = [5, 10, 15, 18, 22, 30, 45, 65].indexOf(age);
  return {
    ...state,
    milestoneIndex,
    phase: { kind: 'romance', choices: {} },
    siblings: state.siblings.map((sibling, i) => ({
      ...sibling,
      path: { skill: 'study', dream: null, stage: 0, encores: 0 } as const,
      bond: {
        character: others[i] ?? '',
        closeness: 0,
        stage: 'met',
        ...bonds[sibling.id],
      },
    })),
  };
};

/** 全員が選び、応援を終える。書いていない人は、仲を深める。 */
const playLove = (
  state: MatchState,
  choices: Readonly<Record<SiblingId, LoveChoice>>,
  context = always,
  cheers: Readonly<Record<SiblingId, SiblingId>> = {},
) => {
  let next = state;
  for (const { id, bond } of state.siblings) {
    const calm = bond?.stage === 'met' ? 'deepen' : 'own';
    next = love(next, id, choices[id] ?? calm, context);
  }
  while (next.phase.kind === 'cheeringLove') {
    const { id } =
      next.siblings.find(
        (each) => viewFor(next, each.id).task.kind === 'cheerLove',
      ) ?? assert.fail();
    next = cheerLove(next, id, cheers[id] ?? null, context);
  }
  return next;
};

const lovedBy = (state: MatchState, id: SiblingId) => {
  const record = state.records.findLast(
    (each) => each.type === 'loved' && each.sibling === id,
  );
  assert.ok(record?.type === 'loved');
  return record;
};

When(
  '{string} が {int} 歳の節目を迎える',
  function (this: LoveWorld, name: string, age: Milestone) {
    assert.ok(name);
    this.age = age;
  },
);
Then(
  /^恋の場面は (届く|届かない)、結婚は (できる|できない)$/,
  function (this: LoveWorld, arrives: string, marries: string) {
    assert.equal(ROMANCE.includes(this.age), arrives === '届く');
    const lover: Bond = { character: RUKA, closeness: 1, stage: 'lover' };
    const canMarry =
      ROMANCE.includes(this.age) &&
      loveOptions(lover, this.age).includes('marry');
    assert.equal(canMarry, marries === 'できる');
  },
);

Given(
  '{string} は料理の道を、{string} は留学の道を選んだ',
  function (this: LoveWorld, cook: string, abroad: string) {
    // 料理は「ものづくり」、留学は「学び」が育つ。
    const none = { study: 0, body: 0, expression: 0, social: 0, craft: 0 };
    const meet = (skills: Partial<typeof none>, latest: string) => {
      const seeker = { skills: { ...none, ...skills }, pastLoves: [] };
      const bond = encounter(lifeCatalog, seeker, [latest], [], () => 0);
      return (
        lifeCatalog.characters.find(({ id }) => id === bond?.character) ??
        assert.fail()
      );
    };
    this.met = {
      [cook]: meet({ craft: 2 }, 'craft'),
      [abroad]: meet({ study: 2 }, 'study'),
    };
  },
);
When('2 人に出会いの場面が届く', function (this: LoveWorld) {
  assert.equal(Object.keys(this.met).length, 2);
});
Then(
  '{string} は料理の道で会う人と、{string} は留学先で会う人と出会う',
  function (this: LoveWorld, cook: string, abroad: string) {
    assert.equal(this.met[cook]?.skill, 'craft');
    assert.equal(this.met[abroad]?.skill, 'study');
  },
);

When(
  '{string} が登場人物のだれかと出会う',
  function (this: LoveWorld, name: string) {
    this.state = romanceAt(15, {});
    assert.ok(find(this.state, name).bond);
  },
);
Then(
  '{string} の性別がどれでも、告白を選べる',
  function (this: LoveWorld, name: string) {
    // 分身にも登場人物にも性別がないので、断る理由になるものがない。
    const { task } = viewFor(this.state, name);
    assert.ok(task.kind === 'love' && task.options.includes('confess'));
    for (const character of lifeCatalog.characters) {
      assert.ok(!('gender' in character));
    }
  },
);

When('{string} が "ルカ" と出会う', function (this: LoveWorld, name: string) {
  this.state = romanceAt(15, { [name]: { character: RUKA } });
});
Then(
  '仲を深める、告白する、友達でいる、から選べる',
  function (this: LoveWorld) {
    const { task } = viewFor(this.state, 'あき');
    assert.ok(task.kind === 'love');
    assert.deepEqual(task.options, ['deepen', 'confess', 'friends']);
  },
);

When(
  '{string} の "ルカ" への告白がうまくいかない',
  function (this: LoveWorld, name: string) {
    const state = romanceAt(15, { [name]: { character: RUKA } });
    this.state = playLove(state, { [name]: 'confess' }, never);
  },
);
Then('{string} はひとりのままである', function (this: LoveWorld, name: string) {
  assert.equal(find(this.state, name).bond?.stage, 'met');
});
Then(
  '{string} に、この恋の思い出が残る',
  function (this: LoveWorld, name: string) {
    assert.ok(find(this.state, name).memories.includes(HEARTBREAK));
    assert.ok(lovedBy(this.state, name).refused);
    const follows = lifeCatalog.scenes.some(
      ({ followsMemory }) => followsMemory === HEARTBREAK,
    );
    assert.ok(follows);
  },
);

Given(
  '{string} と {string} が "ルカ" を好きになり、お互いに知っている',
  function (this: LoveWorld, a: string, b: string) {
    const ruka = { character: RUKA };
    this.state = romanceAt(15, { [a]: ruka, [b]: ruka });
    const { task } = viewFor(this.state, a);
    assert.ok(task.kind === 'love');
    assert.deepEqual(task.rivals, [b]);
  },
);
When(
  '{string} が "ルカ" と恋人になる',
  function (this: LoveWorld, name: string) {
    this.state = playLove(this.state, { [name]: 'confess' });
    assert.deepEqual(find(this.state, name).bond?.stage, 'lover');
  },
);
Then(
  '{string} は "ルカ" と恋人になれない',
  function (this: LoveWorld, name: string) {
    const { bond, pastLoves } = find(this.state, name);
    assert.notEqual(bond?.character, RUKA);
    assert.ok(pastLoves.includes(RUKA));
  },
);
Then('{string} に、別の出会いが届く', function (this: LoveWorld, name: string) {
  const { bond } = find(this.state, name);
  assert.ok(bond && bond.character !== RUKA && bond.stage === 'met');
});

Given(
  '{string} は "ルカ" に告白しようとしている',
  function (this: LoveWorld, name: string) {
    this.before = romanceAt(15, { [name]: { character: RUKA } });
    this.prospect = loveProspect(find(this.before, name), [], lifeCatalog);
  },
);
When(
  '{string} が {string} を応援する',
  function (this: LoveWorld, helper: string, name: string) {
    this.state = playLove(this.before, { [name]: 'confess' }, always, {
      [helper]: name,
    });
  },
);
Then(
  '{string} の告白はうまくいきやすくなる',
  function (this: LoveWorld, name: string) {
    const { length } = lovedBy(this.state, name).cheeredBy;
    const cheered = loveProspect(
      find(this.before, name),
      [],
      lifeCatalog,
      length,
    );
    assert.ok(cheered > this.prospect);
  },
);
Given(
  '{string} は結婚し、{string} は結婚していない',
  function (this: LoveWorld, a: string, b: string) {
    const lover = { character: RUKA, stage: 'lover' } as const;
    this.state = playLove(romanceAt(22, { [a]: lover }), { [a]: 'marry' });
    assert.equal(find(this.state, a).bond?.stage, 'married');
    assert.notEqual(find(this.state, b).bond?.stage, 'married');
  },
);
When('2 人が 65 歳の節目を終える', function (this: LoveWorld) {
  let { state } = this;
  for (const age of ROMANCE.filter((each) => each > 22)) {
    const bonds = Object.fromEntries(
      state.siblings.map(({ id, bond }) => [id, bond ?? {}]),
    );
    const next = romanceAt(age, bonds);
    state = playLove({ ...next, records: state.records }, {});
  }
  this.state = state;
});
Then(
  '結婚の後に、幸せ点を伸ばせる場面が届いた回数は 2 人とも同じである',
  function (this: LoveWorld) {
    const count = (id: SiblingId) =>
      this.state.records.filter(
        (each) =>
          each.type === 'loved' && each.sibling === id && each.milestone > 22,
      ).length;
    assert.ok(count('あき') > 0);
    assert.equal(count('あき'), count('はる'));
  },
);

const LEVEL: Readonly<Record<string, number>> = {
  高い: 2,
  低い: 0,
  深い: 2,
  浅い: 0,
};
Given(
  /^"あき" と "ルカ" の相性は (高い|低い)、仲は (深い|浅い) である$/,
  function (this: LoveWorld, match: string, closeness: string) {
    this.matches = [LEVEL[match] ?? 0, LEVEL[closeness] ?? 0];
  },
);
When('{string} が "ルカ" に告白する', function (this: LoveWorld, name: string) {
  assert.ok(name);
  const [match = 0, closeness = 0] = this.matches;
  this.prospect = prospectOf(match, closeness);
});
Then(
  /^うまくいく見込みは (いちばん高い|両方高いときより低い|いちばん低い)$/,
  function (this: LoveWorld, expected: string) {
    const all = [0, 2].flatMap((m) => [0, 2].map((c) => prospectOf(m, c)));
    const [least, most] = [Math.min(...all), Math.max(...all)];
    if (expected === 'いちばん高い') assert.equal(this.prospect, most);
    else if (expected === 'いちばん低い') assert.equal(this.prospect, least);
    else assert.ok(this.prospect < most && this.prospect > least);
  },
);

const ruka = () =>
  lifeCatalog.characters.find(({ id }) => id === RUKA) ?? assert.fail();
Given('"ルカ" は挑戦を大事にしている', function () {
  assert.equal(ruka().value, '飛び込む');
});
Given(
  '{string} は挑戦する選択を多くし、{string} は少ししかしていない',
  function (this: LoveWorld, a: string, b: string) {
    assert.ok(a && b);
    const bold = { sceneId: 'club-15', choiceId: 'sports' };
    const careful = { sceneId: 'club-15', choiceId: 'science' };
    this.matches = [
      compatibility(ruka(), [bold, bold, careful]),
      compatibility(ruka(), [careful, careful, careful, bold]),
    ];
  },
);
Given('2 人の得意の育ち方は同じである', function () {
  // 相性の計算は、得意を受け取らない。
  assert.equal(compatibility.length, 2);
});
When('"ルカ" との相性を比べる', function (this: LoveWorld) {
  assert.equal(this.matches.length, 2);
});
Then('{string} のほうが相性が高い', function (this: LoveWorld, name: string) {
  assert.ok(name);
  const [a = 0, b = 0] = this.matches;
  assert.ok(a > b);
});

Given(
  '{string} は "ルカ" と出会ったばかりで、大事にしているものは見えない',
  function (this: LoveWorld, name: string) {
    this.state = romanceAt(15, { [name]: { character: RUKA } });
    assert.equal(knownValue(find(this.state, name).bond, lifeCatalog), null);
  },
);
When(
  '{string} が "ルカ" と仲を深める',
  function (this: LoveWorld, name: string) {
    this.state = playLove(this.state, { [name]: 'deepen' });
  },
);
Then('"ルカ" が挑戦を大事にしていることが見える', function (this: LoveWorld) {
  const { bond } = find(this.state, 'あき');
  assert.equal(knownValue(bond, lifeCatalog), '飛び込む');
});

Given(
  '{string} と {string} が、同じ節目で "ルカ" に告白する',
  function (this: LoveWorld, a: string, b: string) {
    this.prospects = { [a]: 6, [b]: 4 };
  },
);
Given(
  'うまくいく見込みは {string} のほうが高い',
  function (this: LoveWorld, name: string) {
    const best = Math.max(...Object.values(this.prospects));
    assert.equal(this.prospects[name], best);
  },
);
When(
  /^告白は、"あき" が (うまくいく|うまくいかない)、"はる" が (うまくいく|うまくいかない) という結果になる$/,
  function (this: LoveWorld, first: string, second: string) {
    const rolls = [first, second].map((result) =>
      result === 'うまくいく' ? 0 : 0.99,
    );
    this.chosen = answerConfessions(
      Object.entries(this.prospects).map(([sibling, prospect]) => ({
        sibling,
        prospect,
      })),
      () => rolls.shift() ?? 0,
    );
  },
);
Then(
  /^"ルカ" の恋人は (?:"(.+)" である|だれでもない)$/,
  function (this: LoveWorld, name: string | null) {
    assert.equal(this.chosen, name ?? null);
  },
);

Given(
  '{string} と {string} が、同じ節目で "ルカ" に告白した',
  function (this: LoveWorld, a: string, b: string) {
    const bond = { character: RUKA };
    this.before = romanceAt(15, { [a]: { ...bond, closeness: 2 }, [b]: bond });
  },
);
When(
  '"ルカ" の返事を、{string} だけが受け取る',
  function (this: LoveWorld, name: string) {
    this.state = playLove(this.before, { あき: 'confess', はる: 'confess' });
    assert.equal(find(this.state, name).bond?.stage, 'lover');
  },
);
