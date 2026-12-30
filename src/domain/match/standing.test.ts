import { describe, expect, it } from 'vitest';
import {
  begin,
  catalogOf,
  choice,
  choosePaths,
  contextOf,
  familyScene,
  fullScenes,
} from '../../../tests/match-fixture.ts';
import { act } from './action.ts';
import type { MatchState } from './match-state.ts';
import { viewFor } from './view.ts';

const rise = choice('上がる', {
  aftermaths: [{ tone: 'good', text: '上がった', pillars: { work: 2 } }],
});
const context = contextOf(
  catalogOf([familyScene(5, [rise, choice('就職')]), ...fullScenes]),
);
const everyone = (points: number) => ({
  あき: points,
  はる: points,
  なつ: points,
});

describe('途中の順位の記録', () => {
  it('始まったときは、全員が同じ点である', () => {
    expect(begin(3, context).standings).toEqual([
      { age: 5, records: 0, points: everyone(30) },
    ]);
  });

  it('点が変わらない操作では、増えない', () => {
    const state = begin(3, context);
    const next = act(
      state,
      'あき',
      { kind: 'choosePath', goal: 'body' },
      context,
    );
    expect(next.standings).toHaveLength(1);
  });

  it('点が変わると、そのときの節目と、記録の数と一緒に残る', () => {
    let state: MatchState = choosePaths(begin(3, context), context);
    for (const [id, choiceId] of [
      ['あき', '上がる'],
      ['はる', '就職'],
      ['なつ', '就職'],
    ] as const) {
      state = act(state, id, { kind: 'choose', choiceId }, context);
    }
    // 次の節目に進んでいても、起きたのは5歳のとき。
    expect(viewFor(state, 'なつ').age).toBe(10);
    expect(viewFor(state, 'なつ').standings.at(-1)).toEqual({
      age: 5,
      records: 7,
      // 仕事で5点上がり、代わりに下がる柱で3点下がる。
      points: { ...everyone(30), あき: 32 },
    });
  });

  it('夢の段階の点も入る', () => {
    const state = begin(3, context);
    const siblings = state.siblings.map((sibling, i) =>
      i === 0
        ? {
            ...sibling,
            path: {
              skill: 'craft',
              dream: null,
              stage: 1,
              encores: 0,
            } as const,
          }
        : sibling,
    );
    const next = act(
      { ...state, siblings },
      'はる',
      { kind: 'choosePath', goal: 'body' },
      context,
    );
    expect(next.standings?.at(-1)?.points.あき).toBe(33);
  });

  it('前の版で始めた対戦は、次の操作から残す', () => {
    const old: MatchState = { ...begin(3, context) };
    Reflect.deleteProperty(old, 'standings');
    expect(viewFor(old, 'あき').standings).toEqual([]);
    const next = act(
      old,
      'あき',
      { kind: 'choosePath', goal: 'body' },
      context,
    );
    expect(next.standings).toHaveLength(1);
  });
});
