import { describe, expect, it } from 'vitest';
import {
  chooseUnread as choose,
  advanceTo,
  begin,
  chooseGoals,
  contextOf,
  finishEvent,
  troubleChoice,
} from '../../../tests/match-fixture.ts';
import { centralPillar } from './effort.ts';
import { RuleViolation } from './match-state.ts';
import { viewFor } from './view.ts';

const context = contextOf();

describe('ピンチになる柱', () => {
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

  it('結果が出ると次の人の番になり、始める人は毎回ずれる', () => {
    let state = advanceTo(begin(3, context, 'normal'), 10);
    const order: string[] = [];
    while (state.milestoneIndex < 3) {
      const { turn } = viewFor(state, 'あき');
      const id = turn?.sibling ?? '';
      order.push(id);
      state = choose(state, id, 'はい', context);
      state = finishEvent(state, context);
    }
    // 10歳と15歳で、2回ずつ番が来る。5歳の番は、あきから始まっていた。
    expect(order).toEqual([
      ...['はる', 'なつ', 'あき'],
      ...['なつ', 'あき', 'はる'],
      ...['あき', 'はる', 'なつ'],
      ...['はる', 'なつ', 'あき'],
    ]);
  });

  it('家族の場面では、番がない', () => {
    expect(viewFor(chooseGoals(begin()), 'あき').turn).toBeNull();
    expect(viewFor(advanceTo(begin(), 18), 'あき').turn).toBeNull();
  });
});
