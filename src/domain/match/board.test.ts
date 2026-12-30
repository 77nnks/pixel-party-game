import { describe, expect, it } from 'vitest';
import {
  distancesTo,
  ENTRANCES,
  entranceOf,
  HOME,
  landingsOf,
  neighborsOf,
  placeOfSquare,
  POSITIONS,
  rollDie,
  SQUARES,
  type StopSquare,
  TOWN_SIZE,
} from './board.ts';

const all = Array.from({ length: SQUARES }, (_, square) => square);
const open = (stories: readonly number[] = []): StopSquare[] =>
  all.map((square) => ({
    square,
    passable: stories.includes(square),
    stayable: stories.includes(square),
  }));
/** 山（左上）から進む。右の道と、下の道がある。 */
const CORNER = entranceOf('mountain');
const squaresOf = (roll: number, stops = open(), from = CORNER) =>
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

  it('15の場所の入り口は、どれも交差点か曲がり角にあり、町のどこからでも行ける', () => {
    expect(ENTRANCES.size).toBe(15);
    for (const [place, square] of ENTRANCES) {
      expect(placeOfSquare(square)).toBe(place);
      expect(entranceOf(place)).toBe(square);
      // 端から端まででも、遠すぎない。
      expect(Math.max(...distancesTo(square))).toBeLessThanOrEqual(16);
    }
    expect(placeOfSquare(HOME)).toBe('living-room');
  });

  it('地図の大きさの中に、マスが重ならずに並ぶ', () => {
    const keys = POSITIONS.map(({ x, y }) => `${x},${y}`);
    expect(new Set(keys).size).toBe(SQUARES);
    for (const { x, y } of POSITIONS) {
      expect(x).toBeLessThan(TOWN_SIZE.columns);
      expect(y).toBeLessThan(TOWN_SIZE.rows);
    }
  });

  it('道のりは、隣のマスで1つだけ変わる', () => {
    const distances = distancesTo(HOME);
    expect(distances[HOME]).toBe(0);
    for (const square of all) {
      for (const next of neighborsOf(square)) {
        const gap = (distances[square] ?? 0) - (distances[next] ?? 0);
        expect(Math.abs(gap)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('ちょうど出た目の数だけ先に止まれる', () => {
    expect(squaresOf(1)).toEqual([1, 13]);
    expect(squaresOf(2)).toEqual([2, 18]);
    expect(squaresOf(4)).toEqual([4, 14, 20, 36]);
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
    expect(squaresOf(4, open([CORNER, 1]))).toEqual([CORNER, 1, 4, 14, 20, 36]);
    const [stay] = landingsOf(open([CORNER]), CORNER, 3);
    expect(stay).toEqual({ square: CORNER, path: [] });
  });

  it('通るときにだけ止まれるマスには、残れない', () => {
    const goal = open().map((each) => ({
      ...each,
      passable: each.square === CORNER,
    }));
    expect(squaresOf(2, goal)).not.toContain(CORNER);
    expect(squaresOf(3, goal, 2)).toContain(CORNER);
  });

  it('届かない続きのマスには、止まれない', () => {
    expect(squaresOf(1, open([14]))).toEqual([1, 13]);
  });

  it('呼ばれているマスには、目が足りなくても、いちばん近い道で行ける', () => {
    const stops = open().map((each) => ({ ...each, calls: each.square === 4 }));
    expect(squaresOf(1, stops)).toEqual([1, 4, 13]);
    const called = landingsOf(stops, CORNER, 1).find(
      ({ square }) => square === 4,
    );
    expect(called?.path).toEqual([1, 2, 3, 4]);
  });
});
