import { describe, expect, it } from 'vitest';
import { startContest } from '../minigame/contest.ts';
import { HOME } from './board.ts';
import {
  advanceTo,
  ageOf,
  begin,
  catalogOf,
  choice,
  chooseAll,
  choosePaths,
  claimChoice,
  contextOf,
  familyScene,
  find,
  finishEvent,
  fullScenes,
  plainScene,
  troubleChoice,
  withPillars,
} from '../../../tests/match-fixture.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  choosePath,
  reconsider,
  settleShowdown,
  startMatch,
  submitScore,
} from './match.ts';
import { type MatchState, RuleViolation } from './match-state.ts';
import { pickAftermath } from './scenes.ts';
import { spotsFor } from './spots.ts';
import { viewFor } from './view.ts';

const context = contextOf();
const owed = (state: MatchState) =>
  state.gratitudes.map(({ giver, receiver, status }) => [
    receiver,
    giver,
    status,
  ]);

describe('誕生と進路', () => {
  it.each([1, 5])('%i 人では始められない', (count) => {
    const siblings = Array.from({ length: count }, (_, i) => ({
      id: `${i}`,
      name: `${i}`,
    }));
    expect(() =>
      startMatch({ lifeLength: 'short', siblings }, context),
    ).toThrow(RuleViolation);
  });

  it('選べない進路と、選び直しは受け付けない', () => {
    const state = begin(2);
    const decided = choosePath(state, 'あき', 'craft', context);

    // 夢は18歳から。
    expect(() => choosePath(state, 'あき', 'architect', context)).toThrow(
      RuleViolation,
    );
    expect(() => choosePath(decided, 'あき', 'craft', context)).toThrow(
      RuleViolation,
    );
  });

  it('決めたときと変えたときだけ、記録に残る', () => {
    const headedOf = (state: MatchState) =>
      state.records.filter(({ type }) => type === 'headed');
    expect(headedOf(choosePaths(begin(2)))).toHaveLength(2);
    expect(headedOf(advanceTo(begin(2), 15))).toHaveLength(2);
    // 18歳では、全員が夢を決める。
    expect(headedOf(advanceTo(begin(2), 65))).toHaveLength(4);
  });

  it('順番に合わない操作は受け付けない', () => {
    const state = begin(2);
    expect(() => choose(state, 'あき', 'はい', context)).toThrow(RuleViolation);
    expect(() => askForHelp(state, 'あき', null, context)).toThrow(
      RuleViolation,
    );
    expect(() => choosePath(state, 'だれか', 'craft', context)).toThrow(
      RuleViolation,
    );
  });

  it('全員が進路を決めると、5歳の場面が始まる', () => {
    const state = choosePaths(begin());
    expect(ageOf(state)).toBe(5);
    expect(state.phase.kind).toBe('choosing');
  });
});

describe('場面', () => {
  it('続きの場面と家族の場面は、別のマスで待っている', () => {
    const catalog = catalogOf([
      ...fullScenes.filter(({ milestone }) => milestone !== 5),
      plainScene('犬', 5, { choices: [choice('はい', { memory: '犬' })] }),
      plainScene('石', 5),
      familyScene(10),
      plainScene('犬の続き', 10, { followsMemory: '犬' }),
    ]);
    const ctx = contextOf(catalog);
    const state = advanceTo(begin(2, ctx), 10, ctx);
    const sibling = {
      ...(state.siblings[0] ?? expect.fail()),
      memories: ['犬'],
    };
    const { spots } = spotsFor(
      catalog,
      10,
      { ...state, dealtScenes: [] },
      sibling,
      () => 0,
    );
    expect(spots.filter(({ follows }) => follows)).toMatchObject([
      { kind: 'event', sceneId: '犬の続き' },
    ]);
    expect(spots.filter(({ kind }) => kind === 'family')).toMatchObject([
      { square: HOME, sceneId: '家族10', follows: false },
    ]);
  });

  it('同じ場面は、家族の場面を除いて2人に届かない', () => {
    let state = choosePaths(begin(4, context, 'long'));
    const dealt: string[] = [];
    while (state.phase.kind === 'choosing') {
      dealt.push(...new Set(Object.values(state.phase.scenes)));
      state = chooseAll(state, {});
    }
    expect(state.phase.kind).toBe('finished');
    expect(new Set(dealt).size).toBe(dealt.length);
  });

  it('得意が足りない道は選べない', () => {
    const ctx = contextOf(
      catalogOf([
        plainScene('店', 5, {
          choices: [choice('開く', { requires: { skill: 'craft', level: 1 } })],
        }),
        plainScene('石', 5),
      ]),
    );
    const state = choosePaths(begin(2, ctx), ctx);
    expect(() => choose(state, 'あき', '開く', ctx)).toThrow(RuleViolation);
  });

  it('得意が育つほど、よい結果が起きる範囲が広がる', () => {
    const [sibling] = begin(2).siblings;
    if (!sibling) throw new Error();
    const path = choice('店', {
      helpfulSkill: 'craft',
      aftermaths: [
        { tone: 'good', text: '', pillars: {} },
        { tone: 'soso', text: '', pillars: {} },
        { tone: 'bad', text: '', pillars: {} },
      ],
    });
    const goodCount = (craft: number) =>
      Array.from({ length: 100 }, (_, i) =>
        pickAftermath(
          path,
          { ...sibling, skills: { ...sibling.skills, craft } },
          () => i / 100,
        ),
      ).filter(({ tone }) => tone === 'good').length;

    expect([goodCount(0), goodCount(1), goodCount(4)]).toEqual([34, 50, 72]);
  });
});

describe('家の力', () => {
  const at18 = () => advanceTo(begin(), 18);

  it('足りれば、望んだ人が使って減る', () => {
    const state = chooseAll(at18(), { はる: '進学' });
    expect(find(state, 'はる').memories).toEqual(['進学した']);
    expect(state.support).toBe(0);
    expect(ageOf(state)).toBe(22);
  });

  it('勝負しか残らなければ、順位の上から使う', () => {
    let state = chooseAll(at18(), {
      あき: '進学',
      はる: '進学',
      なつ: 'ゆずる',
    });
    state = reconsider(state, 'あき', 'compete', context);
    state = reconsider(state, 'はる', 'compete', context);
    expect(() => settleShowdown(state, ['はる'], context)).toThrow(
      RuleViolation,
    );
    state = settleShowdown(state, ['はる', 'あき'], context);

    expect(find(state, 'はる').memories).toEqual(['進学した']);
    expect(find(state, 'あき').memories).toEqual(['働いた']);
    expect(owed(state)).toEqual([['はる', 'なつ', 'open']]);
  });

  it('全員がゆずると、恩はできず仲が深まり、持ち越す', () => {
    const before = at18();
    let state = chooseAll(before, { あき: '進学', はる: '進学' });
    state = reconsider(state, 'あき', 'yield', context);
    state = reconsider(state, 'はる', 'yield', context);

    expect(state.support).toBe(1);
    expect(state.gratitudes).toEqual([]);
    const gained = (id: string) =>
      find(state, id).pillars.siblings - find(before, id).pillars.siblings;
    expect(['あき', 'はる', 'なつ'].map(gained)).toEqual([1, 1, 0]);
    const recorded = state.records.flatMap((record) =>
      record.type === 'chose' && record.milestone === 18
        ? [record.changes?.pillars.siblings ?? 0]
        : [],
    );
    expect(recorded).toEqual([1, 1, 0]);
  });

  it('残っていなければ望めない', () => {
    const ctx = contextOf(catalogOf([familyScene(5), ...fullScenes], {}));
    const state = choosePaths(begin(2, ctx), ctx);
    expect(() => choose(state, 'あき', claimChoice.id, ctx)).toThrow(
      RuleViolation,
    );
  });

  it('望んでいない人は考え直せない', () => {
    const state = chooseAll(at18(), { あき: '進学', はる: '進学' });
    expect(() => reconsider(state, 'なつ', 'yield', context)).toThrow(
      RuleViolation,
    );
  });
});

describe('困ったとき', () => {
  /** はるが、18歳でなつにゆずられた恩を持って45歳になる。 */
  const at45 = () => {
    const state = chooseAll(advanceTo(begin(), 18), {
      はる: '進学',
      なつ: 'ゆずる',
    });
    // 家族の行事で伸びた分を戻し、だれも同じ柱から始める。
    const same = { siblings: 2, freeTime: 2 };
    return ['あき', 'はる', 'なつ'].reduce(
      (next, id) => withPillars(next, id, same),
      advanceTo(state, 45),
    );
  };
  const troubled = (state = at45()) => chooseAll(state, { なつ: '困る' });
  const pillars = (state: MatchState, id: string) => find(state, id).pillars;

  it('助けると、余裕が減り、仲が深まり、恩が終わる', () => {
    const before = troubled();
    let state = askForHelp(before, 'なつ', 'はる', context);
    state = finishEvent(
      answerRequest(state, 'はる', 'なつ', 'help', context),
      context,
    );

    expect(pillars(state, 'はる')).toMatchObject({ money: 1, siblings: 3 });
    expect(pillars(state, 'なつ')).toMatchObject({ work: 4, siblings: 3 });
    expect(owed(state)).toEqual([['はる', 'なつ', 'repaid']]);
    expect(ageOf(state)).toBe(65);
  });

  it('恩がある相手を断ると、恩がないときより仲が悪くなる', () => {
    const refuse = (to: string) => {
      const asked = askForHelp(troubled(), 'なつ', to, context);
      return answerRequest(asked, to, 'なつ', 'refuse', context);
    };
    expect(pillars(refuse('はる'), 'はる')).toMatchObject({
      money: 2,
      siblings: 0,
    });
    expect(pillars(refuse('あき'), 'あき').siblings).toBe(1);
    expect(pillars(refuse('あき'), 'なつ').work).toBe(3);
  });

  it('余裕がないと断るしかなく、その印が残る', () => {
    const poor = withPillars(at45(), 'はる', { money: 0, freeTime: 0 });
    const state = askForHelp(troubled(poor), 'なつ', 'はる', context);

    expect(() => answerRequest(state, 'はる', 'なつ', 'help', context)).toThrow(
      RuleViolation,
    );
    const refused = answerRequest(state, 'はる', 'なつ', 'refuse', context);
    expect(refused.records).toContainEqual(
      expect.objectContaining({ type: 'refused', forced: true }),
    );
  });

  it('2人に頼まれて余裕が1回分なら、1人しか助けられない', () => {
    const poor = withPillars(at45(), 'はる', { money: 0, freeTime: 1 });
    let state = chooseAll(poor, { なつ: '困る', あき: '困る' });
    expect(() => askForHelp(state, 'なつ', 'あき', context)).toThrow(
      RuleViolation,
    );
    state = askForHelp(state, 'なつ', 'はる', context);
    state = askForHelp(state, 'あき', 'はる', context);
    state = answerRequest(state, 'はる', 'あき', 'help', context);
    expect(() => answerRequest(state, 'はる', 'なつ', 'help', context)).toThrow(
      RuleViolation,
    );
    state = answerRequest(state, 'はる', 'なつ', 'refuse', context);

    expect(state.records).toContainEqual(
      expect.objectContaining({ type: 'refused', to: 'なつ', forced: true }),
    );
  });

  it('余裕があるうちに断ったなら、その後で使いきっても、余裕がなかったことにはならない', () => {
    const poor = withPillars(at45(), 'はる', { money: 0, freeTime: 1 });
    let state = chooseAll(poor, { なつ: '困る', あき: '困る' });
    state = askForHelp(state, 'なつ', 'はる', context);
    state = askForHelp(state, 'あき', 'はる', context);
    state = answerRequest(state, 'はる', 'なつ', 'refuse', context);
    state = answerRequest(state, 'はる', 'あき', 'help', context);

    const answers = state.records.filter(
      ({ type }) => type === 'refused' || type === 'helped',
    );
    expect(answers).toEqual([
      expect.objectContaining({ type: 'refused', to: 'なつ' }),
      expect.objectContaining({ type: 'helped', to: 'あき' }),
    ]);
    expect(answers[0]).not.toHaveProperty('forced');
  });

  it('全員が困ると、だれにも頼めず、受け入れると外からの助けが届く', () => {
    let state = chooseAll(at45(), {
      あき: '困る',
      はる: '困る',
      なつ: '困る',
    });
    for (const id of ['あき', 'はる', 'なつ']) {
      expect(viewFor(state, id).task).toMatchObject({ candidates: [] });
      state = askForHelp(state, id, null, context);
    }
    state = finishEvent(state, context);
    expect(ageOf(state)).toBe(65);
    expect(
      ['あき', 'はる', 'なつ'].map((id) => pillars(state, id).work),
    ).toEqual([3, 3, 3]);
  });

  it('恩がある相手を断った人は、後でその相手に頼めない', () => {
    const ctx = contextOf(
      catalogOf([
        ...fullScenes,
        familyScene(18),
        familyScene(30),
        familyScene(45, [choice('就職'), troubleChoice()]),
      ]),
    );
    let state = chooseAll(
      advanceTo(begin(3, ctx), 18, ctx),
      { はる: '進学', なつ: 'ゆずる' },
      ctx,
    );
    state = chooseAll(advanceTo(state, 30, ctx), { なつ: '困る' }, ctx);
    state = askForHelp(state, 'なつ', 'はる', ctx);
    state = answerRequest(state, 'はる', 'なつ', 'refuse', ctx);
    state = advanceTo(finishEvent(state, ctx), 45, ctx);
    state = chooseAll(state, { はる: '困る' }, ctx);

    expect(() => askForHelp(state, 'はる', 'なつ', ctx)).toThrow(RuleViolation);
    expect(askForHelp(state, 'はる', 'あき', ctx).phase.kind).toBe(
      'answeringHelp',
    );
  });
});

it('同名でも別の識別子で参加でき、同じ識別子は拒否する', () => {
  const siblings = [
    { id: 'p1', name: 'あき' },
    { id: 'p2', name: 'あき' },
  ];
  expect(
    startMatch({ lifeLength: 'short', siblings }, context).siblings,
  ).toHaveLength(2);
  expect(() =>
    startMatch(
      {
        lifeLength: 'short',
        siblings: siblings.map((s) => ({ ...s, id: 'p1' })),
      },
      context,
    ),
  ).toThrow(RuleViolation);
});

it('中位だけが同点なら、再挑戦した2人だけに両方の記録を残す', () => {
  const ids = ['あき', 'はる', 'なつ', 'ふゆ'];
  let state: MatchState = {
    ...begin(4),
    milestoneIndex: 1,
    phase: { kind: 'familyEvent', contest: startContest('運動会', ids) },
  };
  for (const [id, score] of [
    ['あき', -10],
    ['はる', -100],
    ['なつ', -100],
    ['ふゆ', -200],
    ['はる', -250],
    ['なつ', 0],
  ] as const)
    state = submitScore(state, id, score, context);
  expect(state.records.find((r) => r.type === 'contested')?.ranking).toEqual([
    { id: 'あき', score: -10 },
    { id: 'なつ', score: -100, replayScore: 0 },
    { id: 'はる', score: -100, replayScore: -250 },
    { id: 'ふゆ', score: -200 },
  ]);
});
