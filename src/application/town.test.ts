import { describe, expect, it } from 'vitest';
import { catalogOf, choice, plainScene } from '../../tests/match-fixture.ts';
import type { LifePillars } from '../domain/life-catalog/types.ts';
import { focusText } from './focus-texts.ts';
import { squaresOf, stopsOf } from './town.ts';

const lifts = (id: string, pillars: Partial<LifePillars>) =>
  choice(id, { aftermaths: [{ tone: 'good', text: id, pillars }] });
const catalog = catalogOf([
  plainScene('祭り', 15, {
    place: 'shopping-street',
    choices: [
      lifts('屋台', { money: 1 }),
      lifts('店番', { money: 1 }),
      lifts('踊る', { freeTime: 1 }),
      lifts('踊って働く', { work: 1 }),
      choice('帰る'),
    ],
  }),
]);

describe('町の地図', () => {
  it('行き先の札に、起きそうなことと、伸びる道が多い柱を2つまで出す', () => {
    const spot = {
      sceneId: '祭り',
      follows: true,
      meets: ['はる'],
      square: 4,
      direction: 'right' as const,
    };
    const task = {
      kind: 'chooseSpot' as const,
      spots: [spot],
      reachable: [spot],
    };
    expect(stopsOf({ task }, catalog)).toEqual([
      {
        ...spot,
        place: 'shopping-street',
        title: '祭り',
        rises: ['money', 'freeTime'],
      },
    ]);
    expect(stopsOf({ task: { ...task, reachable: [] } }, catalog)).toEqual([]);
    expect(stopsOf({ task: { kind: 'wait' } }, catalog)).toEqual([]);
  });

  it('続きの印は、自分の番のときだけ見える', () => {
    const board = { squares: {}, open: [4, 5], roll: null };
    const spots = [{ sceneId: '祭り', follows: true, meets: [], square: 4 }];
    const mine = squaresOf({
      board,
      task: { kind: 'chooseSpot', spots, reachable: [] },
    });
    expect(mine).toHaveLength(12);
    expect(mine.filter(({ isOpen }) => isOpen)).toEqual([
      { square: 4, isOpen: true, follows: true },
      { square: 5, isOpen: true, follows: false },
    ]);
    const others = squaresOf({ board, task: { kind: 'wait' } });
    expect(others.some(({ follows }) => follows)).toBe(false);
  });
});

describe('今年がんばること', () => {
  it('年齢に合わせて、言い方が変わる', () => {
    const texts = ([5, 15, 30, 65] as const).map((age) =>
      focusText('work', age),
    );
    expect(new Set(texts).size).toBe(4);
  });
});
