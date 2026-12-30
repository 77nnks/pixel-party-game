import { describe, expect, it } from 'vitest';
import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import { destinationOf, type LifePath } from '../domain/match/life-path.ts';
import { catalogOf, choice, plainScene } from '../../tests/match-fixture.ts';
import { entranceOf, HOME, SQUARES } from '../domain/match/board.ts';
import type { Card, WalkPlay } from '../domain/match/cards.ts';
import type { Reachable } from '../domain/match/match.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { LifePillars, SquareKind } from '../domain/life-catalog/types.ts';
import { squaresOf, stopsOf, walkOf, whereabouts } from './town.ts';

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

const me = {
  hand: [] as readonly Card[],
  path: null as LifePath | null,
} as MatchView['me'];
const SHOPS = entranceOf('shopping-street');
const spotAt = (square: number, more: Partial<Reachable> = {}): Reachable => ({
  square,
  kind: 'event',
  follows: false,
  meets: [],
  path: [square],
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
      spotAt(SHOPS, { sceneId: '祭り', follows: true, meets: ['はる'] }),
    ]);
    expect(stopsOf({ task, me }, catalog)).toEqual([
      {
        square: SHOPS,
        kind: 'event',
        follows: true,
        goal: false,
        meets: ['はる'],
        path: [SHOPS],
        place: 'shopping-street',
        title: '祭り',
        rises: ['money', 'freeTime'],
      },
    ]);
    const before = { ...task, reachable: [] };
    expect(stopsOf({ task: before, me }, catalog)).toEqual([]);
    expect(stopsOf({ task: { kind: 'wait' }, me }, catalog)).toEqual([]);
  });

  it('四択のないマスの札は、止まると起きることを言う', () => {
    const titleOf = (
      kind: SquareKind,
      hand: readonly Card[] = [],
      path: LifePath | null = null,
    ) =>
      stopsOf(
        { task: taskOf([spotAt(5, { kind })]), me: { ...me, hand, path } },
        catalog,
      )[0]?.title;
    expect(titleOf('pay')).toBe('おこづかいをもらう');
    const path = { skill: 'body', dream: 'climber', stage: 2, encores: 0 };
    expect(titleOf('pay', [], path as LifePath)).toBe('登山家のお給料をもらう');
    expect(titleOf('item')).toBe('アイテムを1つもらう');
    expect(titleOf('item', ['share', 'charm', 'twin'])).toMatch(/お金/);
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

  it('目的地の札は、挑む試練を言う', () => {
    const path = { skill: 'body', dream: null, stage: 0, encores: 0 } as const;
    const square = entranceOf(destinationOf(path, lifeCatalog));
    const [stop] = stopsOf(
      {
        task: taskOf([spotAt(square, { goal: true })]),
        me: { ...me, path },
      },
      catalog,
    );
    expect(stop).toMatchObject({ goal: true, rises: [] });
    expect(stop?.title).toMatch(/^「.+」に挑む$/);
  });

  it('1マスずつ選んだ道で、残りと、次に進めるマスがわかる', () => {
    const spots = Array.from({ length: SQUARES }, (_, square) =>
      spotAt(square, {
        follows: square === 18,
        ...(square === 2 && { goal: true as const }),
      }),
    );
    // 左上の山から進む。
    const start = walkOf(spots, 0, 3, []);
    expect(start).toMatchObject({ at: 0, left: 3, next: [1, 13] });
    expect(start.canStop).toBe(false);
    expect(start.ends.map(({ square }) => square)).toContain(3);

    // 続きのマスと目的地では、目が余っていても止まれる。
    const onStory = walkOf(spots, 0, 3, [13, 18]);
    expect(onStory).toMatchObject({ at: 18, left: 1, canStop: true });
    expect(onStory.ends.map(({ square }) => square).sort()).toEqual([19, 31]);
    expect(walkOf(spots, 0, 3, [1, 2]).canStop).toBe(true);
    // 目的地から歩き始めるときは、まず離れる。
    expect(walkOf(spots, 2, 3, []).canStop).toBe(false);

    const end = walkOf(spots, 0, 3, [13, 18, 19]);
    expect(end).toMatchObject({ at: 19, left: 0, next: [], ends: [] });
    expect(end.canStop).toBe(true);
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
    expect(whereabouts(view, -1)).toEqual({ あき: HOME, はる: HOME });
    expect(whereabouts(view, 1)).toEqual({ あき: 3, はる: 5 });
    // はるは、あきが元いたマスへ移る。
    expect(whereabouts(view, 2)).toEqual({ あき: 6, はる: 3 });
  });
});
