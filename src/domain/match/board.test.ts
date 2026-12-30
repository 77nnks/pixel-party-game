import { describe, expect, it } from 'vitest';
import {
  HOME,
  landingsOf,
  neighborsOf,
  rollDie,
  SQUARES,
  type StopSquare,
} from './board.ts';

const all = Array.from({ length: SQUARES }, (_, square) => square);
const open = (stories: readonly number[] = []): StopSquare[] =>
  all.map((square) => ({
    square,
    passable: stories.includes(square),
    stayable: stories.includes(square),
  }));
const squaresOf = (roll: number, stops = open(), from = HOME) =>
  landingsOf(stops, from, roll)
    .map(({ square }) => square)
    .sort((a, b) => a - b);

describe('町のすごろく', () => {
  it('サイコロは1から6まで', () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999)).toBe(6);
  });

  it('道はどちらからも通れて、行き止まりがない', () => {
    for (const square of all) {
      const next = neighborsOf(square);
      expect(next.length).toBeGreaterThanOrEqual(2);
      for (const each of next) expect(neighborsOf(each)).toContain(square);
    }
  });

  it('ちょうど出た目の数だけ先に止まれる', () => {
    expect(squaresOf(1)).toEqual([1, 2]);
    expect(squaresOf(2)).toEqual([3, 22]);
    expect(squaresOf(3)).toEqual([4, 21, 23]);
  });

  it('通る道は隣どうしでつながり、すぐには引き返さない', () => {
    for (const from of all) {
      for (let roll = 1; roll <= 12; roll += 1) {
        const landings = landingsOf(open(), from, roll);
        expect(landings.length).toBeGreaterThanOrEqual(2);
        for (const { square, path } of landings) {
          expect(path).toHaveLength(roll);
          expect(path.at(-1)).toBe(square);
          const walked = [from, ...path];
          path.forEach((each, i) => {
            expect(neighborsOf(walked[i] ?? -1)).toContain(each);
            expect(each).not.toBe(walked[i - 1]);
          });
        }
      }
    }
  });

  it('続きのマスは、通るときに止まれ、今いるなら残れる', () => {
    expect(squaresOf(3, open([0, 1]))).toEqual([0, 1, 4, 21, 23]);
    const [stay] = landingsOf(open([0]), 0, 3);
    expect(stay).toEqual({ square: 0, path: [] });
  });

  it('届かない続きのマスには、止まれない', () => {
    expect(squaresOf(1, open([14]))).toEqual([1, 2]);
  });

  it('呼ばれているマスには、目が足りなくても、いちばん近い道で行ける', () => {
    const stops = open().map((each) => ({ ...each, calls: each.square === 4 }));
    expect(squaresOf(1, stops)).toEqual([1, 2, 4]);
    const called = landingsOf(stops, 0, 1).find(({ square }) => square === 4);
    expect(called?.path).toEqual([2, 3, 4]);
  });
});
