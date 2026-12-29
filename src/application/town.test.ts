import { describe, expect, it } from 'vitest';
import { catalogOf, choice, plainScene } from '../../tests/match-fixture.ts';
import type { LifePillars } from '../domain/life-catalog/types.ts';
import { focusText } from './focus-texts.ts';
import { stopsOf, whereabouts } from './town.ts';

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
    const spot = { sceneId: '祭り', follows: true, meets: ['はる'] };
    const task = { kind: 'chooseSpot' as const, spots: [spot] };
    expect(stopsOf({ task }, catalog)).toEqual([
      {
        ...spot,
        place: 'shopping-street',
        title: '祭り',
        rises: ['money', 'freeTime'],
      },
    ]);
    expect(stopsOf({ task: { kind: 'wait' } }, catalog)).toEqual([]);
  });

  it('出かけた人はその場所に、ほかの人はわが家にいる', () => {
    const went = {
      type: 'chose' as const,
      sibling: 'はる',
      milestone: 15 as const,
      sceneId: '祭り',
      choiceId: '踊る',
      path: '踊る',
      text: '',
      tone: 'good' as const,
      support: 'none' as const,
    };
    const order = ['あき', 'はる'];
    expect(whereabouts({ records: [went], age: 15, order }, catalog)).toEqual([
      { id: 'あき', place: 'living-room' },
      { id: 'はる', place: 'shopping-street' },
    ]);
    expect(
      whereabouts({ records: [went], age: 18, order }, catalog)[1]?.place,
    ).toBe('living-room');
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
