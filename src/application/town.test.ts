import { describe, expect, it } from 'vitest';
import { catalogOf, choice, plainScene } from '../../tests/match-fixture.ts';
import type { Card, WalkPlay } from '../domain/match/cards.ts';
import type { Reachable } from '../domain/match/match.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { LifePillars, SquareKind } from '../domain/life-catalog/types.ts';
import { focusText } from './focus-texts.ts';
import { squaresOf, stopsOf, whereabouts } from './town.ts';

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

const me = { hand: [] as readonly Card[] } as MatchView['me'];
const spotAt = (square: number, more: Partial<Reachable> = {}): Reachable => ({
  square,
  kind: 'event',
  follows: false,
  meets: [],
  direction: 'right',
  ...more,
});
const taskOf = (reachable: readonly Reachable[]) => ({
  kind: 'chooseSpot' as const,
  spots: reachable,
  reachable,
});

describe('町の地図', () => {
  it('行き先の札に、起きそうなことと、伸びる道が多い柱を2つまで出す', () => {
    const task = taskOf([
      spotAt(4, { sceneId: '祭り', follows: true, meets: ['はる'] }),
    ]);
    expect(stopsOf({ task, me, age: 15 }, catalog)).toEqual([
      {
        square: 4,
        kind: 'event',
        follows: true,
        meets: ['はる'],
        direction: 'right',
        place: 'shopping-street',
        title: '祭り',
        rises: ['money', 'freeTime'],
      },
    ]);
    const before = { ...task, reachable: [] };
    expect(stopsOf({ task: before, me, age: 15 }, catalog)).toEqual([]);
    expect(stopsOf({ task: { kind: 'wait' }, me, age: 15 }, catalog)).toEqual(
      [],
    );
  });

  it('四択のないマスの札は、止まると起きることを言う', () => {
    const titleOf = (
      kind: SquareKind,
      age: MatchView['age'] = 15,
      hand: readonly Card[] = [],
    ) =>
      stopsOf(
        { task: taskOf([spotAt(5, { kind })]), age, me: { ...me, hand } },
        catalog,
      )[0]?.title;
    expect(titleOf('pay')).toBe('おこづかいをもらう');
    expect(titleOf('pay', 30)).toBe('お給料をもらう');
    expect(titleOf('item')).toBe('アイテムを1つもらう');
    expect(titleOf('item', 15, ['share', 'charm', 'twin'])).toMatch(/お金/);
  });

  it('続きの印は、自分の番のときだけ見える', () => {
    const board = {
      squares: {},
      kinds: ['family', 'rest', 'event'] as const,
      roll: null,
      dice: [],
      used: null,
    };
    const task = taskOf([spotAt(2, { follows: true })]);
    expect(squaresOf({ board, task })).toEqual([
      { square: 0, kind: 'family', follows: false },
      { square: 1, kind: 'rest', follows: false },
      { square: 2, kind: 'event', follows: true },
    ]);
    const others = squaresOf({ board, task: { kind: 'wait' } });
    expect(others.some(({ follows }) => follows)).toBe(false);
  });

  it('記録から、そのときに全員がいたマスがわかる', () => {
    const landed = (sibling: string, square: number, used?: WalkPlay) =>
      ({
        type: 'landed',
        milestone: 5,
        sibling,
        square,
        kind: 'event',
        roll: 1,
        met: [],
        ...(used && { used }),
      }) as const;
    const view = {
      order: ['あき', 'はる'],
      records: [
        landed('あき', 3),
        landed('はる', 5),
        landed('あき', 6, { card: 'swap', to: 'はる' }),
      ],
    };
    expect(whereabouts(view, -1)).toEqual({ あき: 0, はる: 0 });
    expect(whereabouts(view, 1)).toEqual({ あき: 3, はる: 5 });
    // はるは、あきが元いたマスへ移る。
    expect(whereabouts(view, 2)).toEqual({ あき: 6, はる: 3 });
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
