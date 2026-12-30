import { describe, expect, it } from 'vitest';
import type { LifeRecord, Standing } from '../domain/match/match-state.ts';
import type { Milestone } from '../domain/shared/types.ts';
import { announceStandings, standingsNow } from './standings.ts';

const order = ['a', 'b', 'c'];
const at = (
  age: Milestone,
  records: number,
  a: number,
  b: number,
  c: number,
): Standing => ({ age, records, points: { a, b, c } });
const nameOf = (id: string) => id;
const headline = (...standings: Standing[]) =>
  announceStandings({ order, standings }, 10, nameOf)?.headline;
const start = at(5, 0, 30, 30, 30);

describe('今の順位', () => {
  const loud: LifeRecord = {
    type: 'landed',
    milestone: 5,
    sibling: 'a',
    square: 1,
    kind: 'rest',
    roll: 1,
    met: [],
  };
  const quiet: LifeRecord = {
    type: 'headed',
    milestone: 5,
    sibling: 'a',
    path: { skill: 'craft', dream: null, stage: 0, encores: 0 },
  };
  const view = {
    order,
    records: [loud, loud],
    standings: [start, at(5, 2, 35, 30, 33)],
  };

  it('途中までしか見ていなければ、前の点のまま', () => {
    expect(standingsNow(view, { age: 5, done: ['record:0'] })).toEqual([
      { id: 'a', points: 30, rank: null },
      { id: 'b', points: 30, rank: null },
      { id: 'c', points: 30, rank: null },
    ]);
  });
  it('そこまでの記録を見終わると、変わる', () => {
    const done = ['record:1', 'record:0'];
    expect(
      standingsNow(view, { age: 5, done }).map(({ rank }) => rank),
    ).toEqual([1, 3, 2]);
  });
  it('別に見せない記録が間にあっても、止まらない', () => {
    const records = [quiet, loud, quiet, loud];
    const standings = [start, at(5, 3, 35, 30, 33), at(5, 4, 38, 30, 33)];
    const pointsOf = (done: readonly string[]) =>
      standingsNow({ order, records, standings }, { age: 5, done })[0]?.points;
    expect(pointsOf([])).toBe(30);
    expect(pointsOf(['record:1'])).toBe(35);
    expect(pointsOf(['record:1', 'record:3'])).toBe(38);
  });
  it('点が残っていなければ、何も出さない', () => {
    expect(
      standingsNow({ order, records: [], standings: [] }, { age: 5, done: [] }),
    ).toEqual([]);
  });
});

describe('節目の発表', () => {
  it('順位の順に並べ、動いた点と、順位の上下を出す', () => {
    const standings = [start, at(5, 1, 40, 35, 30), at(10, 4, 41, 44, 30)];
    expect(announceStandings({ order, standings }, 10, nameOf)?.rows).toEqual([
      { id: 'b', points: 44, rank: 1, gain: 9, climbed: 1 },
      { id: 'a', points: 41, rank: 2, gain: 1, climbed: -1 },
      { id: 'c', points: 30, rank: 3, gain: 0, climbed: 0 },
    ]);
  });
  it('その節目で点が動かなければ、前の点のまま発表する', () => {
    const rows = announceStandings(
      { order, standings: [start, at(5, 1, 40, 35, 30)] },
      10,
      nameOf,
    )?.rows;
    expect(rows?.map(({ gain }) => gain)).toEqual([0, 0, 0]);
  });
  it('後の節目の点は、混ぜない', () => {
    const standings = [start, at(10, 2, 33, 30, 30), at(15, 4, 30, 50, 30)];
    expect(
      announceStandings({ order, standings }, 10, nameOf)?.rows[0]?.id,
    ).toBe('a');
  });
  it.each([
    [
      '同点から抜け出す',
      [start, at(10, 1, 35, 30, 30)],
      'aが、1位におどり出た！',
    ],
    [
      '1位を守る',
      [start, at(5, 1, 35, 30, 30), at(10, 2, 36, 33, 30)],
      'aが、1位を守った！ 2位とは3点差。',
    ],
    ['2人が並ぶ', [start, at(10, 1, 35, 35, 30)], 'aとbが、1位で並んだ！'],
    ['全員が同じ', [start], '全員が同じ点。勝負はこれから！'],
  ] as const)('%s', (_, standings, expected) => {
    expect(headline(...standings)).toBe(expected);
  });
  it('点が残っていなければ、発表しない', () => {
    expect(announceStandings({ order, standings: [] }, 10, nameOf)).toBeNull();
  });
});
