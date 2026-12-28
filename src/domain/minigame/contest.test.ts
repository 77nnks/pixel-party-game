import { describe, expect, it } from 'vitest';
import { awaited, NO_RECORD, record, startContest } from './contest.ts';

const play = (scores: readonly (readonly [string, number])[], random = 0) => {
  let contest = startContest('運動会', ['あき', 'はる', 'なつ']);
  let ranking = null;
  for (const [id, score] of scores) {
    ({ contest, ranking } = record(contest, id, score, () => random));
  }
  return { contest, ranking };
};

describe('順位が決まるまで', () => {
  it('全員の記録がそろうまで、順位は出ない', () => {
    const { contest, ranking } = play([['はる', -10]]);
    expect(ranking).toBeNull();
    expect(awaited(contest)).toEqual(['あき', 'なつ']);
  });

  it('記録の良い順に並ぶ', () => {
    const { ranking } = play([
      ['はる', -10],
      ['あき', -30],
      ['なつ', -20],
    ]);
    expect(ranking).toEqual(['はる', 'なつ', 'あき']);
  });

  it('同点の人だけが、もう1回行う', () => {
    const first = [
      ['はる', 2],
      ['あき', 2],
      ['なつ', 3],
    ] as const;
    const { contest, ranking } = play(first);
    expect(ranking).toBeNull();
    expect(awaited(contest)).toEqual(['あき', 'はる']);
    expect(play([...first, ['あき', 1], ['はる', 3]]).ranking).toEqual([
      'なつ',
      'はる',
      'あき',
    ]);
  });

  it('時間切れは、保存できる一番低い記録になる', () => {
    const { contest } = play([['あき', -Infinity]]);
    expect(contest.scores).toEqual({ あき: NO_RECORD });
  });
});
