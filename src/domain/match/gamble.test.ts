import { describe, expect, it } from 'vitest';
import {
  chooseUnread as choose,
  advanceTo,
  begin,
  chooseAll,
  chooseGoals,
  contextOf,
  find,
  finishEvent,
  troubleChoice,
} from '../../../tests/match-fixture.ts';
import { centralPillar, outlookOf, turn } from './gamble.ts';
import { decideCheer, decideGamble } from './match.ts';
import { type MatchState, RuleViolation } from './match-state.ts';
import { viewFor } from './view.ts';

const context = contextOf();
const unlucky = contextOf(undefined, () => 0.99);

/** 全員が選び終え、最初の人の結果が出たところ。 */
const at18 = (choices = {}) =>
  chooseAll(advanceTo(begin(), 18), choices, context, false);

const count = (skill: number, cheers: number) =>
  Array.from({ length: 100 }, (_, i) => turn(skill, cheers, i / 100)).filter(
    (turned) => turned === 'better',
  ).length;

describe('好転しやすさ', () => {
  it.each([
    [0, 0, 30],
    [2, 0, 50],
    [9, 0, 60],
    [0, 2, 50],
    [3, 3, 80],
  ])('得意 %i、応援 %i 人なら100回のうち %i 回', (skill, cheers, better) => {
    expect(count(skill, cheers)).toBe(better);
  });

  it('見込みは、得意が育つほど明るい言葉になる', () => {
    expect([0, 1, 3].map(outlookOf)).toEqual(['faint', 'fair', 'bright']);
  });

  it('中心の柱は、困ったこと、大きく動いた柱、同じ道のほかの結果の順に決める', () => {
    const trouble = troubleChoice('困る', 'money');
    const [bad] = trouble.aftermaths;
    if (!bad) throw new Error();
    expect(centralPillar(trouble, bad)).toBe('money');
    const quiet = { tone: 'soso' as const, text: '', pillars: {} };
    const loud = { ...quiet, pillars: { love: 1, work: 2 } };
    expect(centralPillar(trouble, loud)).toBe('work');
    expect(centralPillar({ ...trouble, aftermaths: [loud] }, quiet)).toBe(
      'work',
    );
    expect(centralPillar({ ...trouble, aftermaths: [quiet] }, quiet)).toBe(
      'freeTime',
    );
  });
});

describe('賭けの進み方', () => {
  it('結果が出た順に、1人ずつ聞かれる', () => {
    let state = at18();
    expect(viewFor(state, 'あき').task).toEqual({
      kind: 'gamble',
      outlook: 'faint',
    });
    expect(viewFor(state, 'はる').task).toEqual({ kind: 'wait' });
    expect(() => decideGamble(state, 'はる', true, context)).toThrow(
      RuleViolation,
    );
    state = decideGamble(state, 'あき', false, context);
    expect(viewFor(state, 'はる').task.kind).toBe('gamble');
    expect(find(state, 'あき').gamblesLeft).toBe(3);
  });

  it('全員が応援するかを決めると、好転か悪化かが出る', () => {
    let state = decideGamble(at18(), 'あき', true, context);
    expect(viewFor(state, 'はる').task).toEqual({
      kind: 'cheer',
      gambler: 'あき',
    });
    expect(viewFor(state, 'あき').task).toEqual({ kind: 'wait' });
    expect(() => decideCheer(state, 'あき', true, context)).toThrow(
      RuleViolation,
    );
    const before = find(state, 'はる').pillars;
    state = decideCheer(state, 'はる', true, context);
    expect(() => decideCheer(state, 'はる', true, context)).toThrow(
      RuleViolation,
    );
    state = decideCheer(state, 'なつ', false, context);

    expect(state.records.at(-1)).toMatchObject({
      type: 'gambled',
      odds: expect.any(Number) as number,
      sibling: 'あき',
      turned: 'better',
      cheeredBy: ['はる'],
    });
    expect(find(state, 'はる').pillars).toEqual(before);
    expect(find(state, 'あき').gamblesLeft).toBe(2);
    expect(viewFor(state, 'はる').task.kind).toBe('gamble');
  });

  it('使い切った人は聞かれない', () => {
    const start = advanceTo(begin(), 18);
    const spent: MatchState = {
      ...start,
      siblings: start.siblings.map((sibling) => ({
        ...sibling,
        gamblesLeft: sibling.id === 'なつ' ? 1 : 0,
      })),
    };
    const state = chooseAll(spent, {}, context, false);
    expect(viewFor(state, 'なつ').task.kind).toBe('gamble');
    expect(viewFor(state, 'あき').task.kind).toBe('wait');
  });

  const troubled = (ctx: typeof context) => {
    let state = chooseAll(advanceTo(begin(), 18), { あき: '困る' }, ctx, false);
    state = decideGamble(state, 'あき', true, ctx);
    state = decideCheer(state, 'はる', false, ctx);
    state = decideCheer(state, 'なつ', false, ctx);
    state = decideGamble(state, 'はる', false, ctx);
    return decideGamble(state, 'なつ', false, ctx);
  };

  it('好転すると困りごとがなくなり、悪化すると1つのまま残る', () => {
    expect(troubled(context).phase.kind).toBe('choosing');
    const worse = troubled(unlucky);
    expect(viewFor(worse, 'あき').task).toMatchObject({
      kind: 'askForHelp',
      trouble: '店が苦しい',
    });
  });
});

describe('番', () => {
  it('1人の番では、番の人だけが選べて、ほかの人にも場面が見える', () => {
    const state = advanceTo(begin(), 10);
    const view = viewFor(state, 'はる');
    expect(view.task).toMatchObject({ kind: 'read', sibling: 'あき' });
    expect(view.turn).toEqual({
      sibling: 'あき',
      sceneId: expect.any(String) as string,
    });
    expect(() => choose(state, 'はる', 'はい', context)).toThrow(RuleViolation);
  });

  it('結果を受け入れると次の人の番になり、始める人は毎回ずれる', () => {
    let state = advanceTo(begin(), 10);
    const order: string[] = [];
    while (state.milestoneIndex < 3) {
      const { turn } = viewFor(state, 'あき');
      const id = turn?.sibling ?? '';
      order.push(id);
      state = choose(state, id, 'はい', context);
      expect(viewFor(state, id).task.kind).toBe('gamble');
      state = finishEvent(decideGamble(state, id, false, context), context);
    }
    expect(order).toEqual(['あき', 'はる', 'なつ', 'はる', 'なつ', 'あき']);
  });

  it('家族の場面では、番がない', () => {
    expect(viewFor(chooseGoals(begin()), 'あき').turn).toBeNull();
    expect(viewFor(advanceTo(begin(), 18), 'あき').turn).toBeNull();
  });
});
