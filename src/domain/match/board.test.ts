import { describe, expect, it } from 'vitest';
import { landingsOf, rollDie, SQUARES } from './board.ts';

const open = (squares: readonly number[], stories: readonly number[] = []) =>
  squares.map((square) => ({
    square,
    passable: stories.includes(square),
    stayable: stories.includes(square),
  }));
const all = Array.from({ length: SQUARES }, (_, square) => square);

describe('町のすごろく', () => {
  it('サイコロは1から6まで', () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999)).toBe(6);
  });

  it('右回りと左回りの、出た目の数だけ先に止まれる', () => {
    expect(landingsOf(open(all), 4, 1)).toEqual([
      { square: 5, direction: 'right' },
      { square: 3, direction: 'left' },
    ]);
    expect(landingsOf(open(all), 11, 3)).toEqual([
      { square: 2, direction: 'right' },
      { square: 8, direction: 'left' },
    ]);
  });

  it('半周と1周は、どちら回りでも同じマスになる', () => {
    expect(landingsOf(open(all), 4, 6)).toEqual([
      { square: 10, direction: 'right' },
    ]);
    expect(landingsOf(open(all), 4, 12)).toEqual([
      { square: 4, direction: 'right' },
    ]);
  });

  it('続きのマスは、通るときに止まれ、今いるなら残れる', () => {
    expect(landingsOf(open(all, [4, 5]), 4, 2)).toEqual([
      { square: 4, direction: 'stay' },
      { square: 5, direction: 'right' },
      { square: 6, direction: 'right' },
      { square: 2, direction: 'left' },
    ]);
  });

  it('通りすぎない続きのマスには、止まれない', () => {
    expect(landingsOf(open(all, [7]), 4, 2)).toEqual([
      { square: 6, direction: 'right' },
      { square: 2, direction: 'left' },
    ]);
  });

  it('呼ばれているマスには、目が足りなくても、近いほうから行ける', () => {
    const squares = open(all).map((each) => ({
      ...each,
      calls: each.square === 8,
    }));
    expect(landingsOf(squares, 0, 1)).toEqual([
      { square: 1, direction: 'right' },
      { square: 11, direction: 'left' },
      { square: 8, direction: 'left' },
    ]);
  });

  it('どこからどの目でも、必ず止まれる', () => {
    for (const from of all) {
      for (let roll = 1; roll <= 12; roll += 1) {
        const { length } = landingsOf(open(all), from, roll);
        expect(length).toBe(roll % 6 === 0 ? 1 : 2);
      }
    }
  });
});
