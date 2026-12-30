import { describe, expect, it } from 'vitest';
import { landingsOf, rollDie, SQUARES } from './board.ts';

const open = (squares: readonly number[], stories: readonly number[] = []) =>
  squares.map((square) => ({ square, follows: stories.includes(square) }));

describe('町のすごろく', () => {
  it('サイコロは1から6まで', () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999)).toBe(6);
  });

  it('右回りと左回りの、出た目だけ先に止まれる', () => {
    expect(landingsOf(open([1, 4, 7, 10]), 4, 2)).toEqual(
      [
        { square: 10, direction: 'right' },
        { square: 10, direction: 'left' },
      ].slice(0, 1),
    );
    expect(landingsOf(open([1, 4, 7, 10]), 4, 1)).toEqual([
      { square: 7, direction: 'right' },
      { square: 1, direction: 'left' },
    ]);
  });

  it('今いるマスは、1周した最後に数える', () => {
    expect(landingsOf(open([4, 7]), 4, 2)).toEqual([
      { square: 4, direction: 'right' },
    ]);
    expect(landingsOf(open([4]), 4, 6)).toEqual([
      { square: 4, direction: 'right' },
    ]);
  });

  it('続きのマスは、通るときに止まれ、今いるなら残れる', () => {
    expect(landingsOf(open([4, 5, 6, 7], [4, 5]), 4, 2)).toEqual([
      { square: 4, direction: 'stay' },
      { square: 5, direction: 'right' },
      { square: 6, direction: 'right' },
    ]);
  });

  it('呼ばれているマスには、目が足りなくても、近いほうから行ける', () => {
    const squares = open([0, 1, 2, 3, 4, 5, 9], [5, 9]).map((each) => ({
      ...each,
      calls: each.square === 5,
    }));
    expect(landingsOf(squares, 0, 1)).toEqual([
      { square: 1, direction: 'right' },
      { square: 9, direction: 'left' },
      { square: 5, direction: 'left' },
    ]);
  });

  it('出来事があれば、どの目でも必ず止まれる', () => {
    for (let from = 0; from < SQUARES; from += 1) {
      for (let roll = 1; roll <= 6; roll += 1) {
        for (const squares of [[0], [3, 9], [0, 1, 2, 3, 4, 5, 6, 7, 8]]) {
          const landings = landingsOf(open(squares), from, roll);
          expect(landings.length).toBeGreaterThan(0);
          expect(landings.length).toBeLessThanOrEqual(2);
        }
      }
    }
    expect(landingsOf([], 0, 3)).toEqual([]);
  });
});
