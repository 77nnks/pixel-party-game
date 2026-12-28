import { describe, expect, it } from 'vitest';
import {
  choice,
  catalogOf,
  contextOf,
  plainScene,
} from '../../../tests/match-fixture.ts';
import type { LifeRecord } from '../match/match-state.ts';
import type { Milestone } from '../shared/types.ts';
import { livingRoomAt, SHELF } from './living-room.ts';

const cake = { name: 'いちごの皿', picture: 'cake' } as const;
const paper = { name: 'ケーキの絵', picture: 'drawing' } as const;
const catalog = catalogOf(
  ([5, 10, 15, 18, 22, 30] as const).map((milestone) =>
    plainScene(`場面${milestone}`, milestone, {
      choices: [
        choice('残る', {
          keepsake: cake,
          claim: { otherwise: { ...choice('別の道'), keepsake: paper } },
        }),
        choice('残らない'),
      ],
    }),
  ),
);
const chose = (
  milestone: Milestone,
  choiceId = '残る',
  support: 'used' | 'missed' = 'used',
  sibling = 'あき',
): LifeRecord => ({
  type: 'chose',
  sibling,
  milestone,
  sceneId: `場面${milestone}`,
  choiceId,
  path: '進んだ道',
  tone: 'good',
  text: '起きたこと',
  support,
});
const room = (records: readonly LifeRecord[], age: number) =>
  livingRoomAt(['あき', 'はる'], records, age, contextOf(catalog).catalog);

describe('実家の居間', () => {
  it('品は、選んだ節目の次から、持ち主の棚に置かれる', () => {
    const records = [chose(5)];
    expect(room(records, 5)[0]?.shelf).toEqual([]);
    const [mine, other] = room(records, 10);
    expect(mine?.shelf).toEqual([
      {
        ...cake,
        owner: 'あき',
        milestone: 5,
        path: '進んだ道',
        text: '起きたこと',
      },
    ]);
    expect(other?.shelf).toEqual([]);
  });

  it('家の力を使えなかった人には、別の道の品が残る', () => {
    const [mine] = room([chose(5, '残る', 'missed')], 10);
    expect(mine?.shelf.map(({ name }) => name)).toEqual([paper.name]);
  });

  it('品の決まっていない選択と、選択ではない記録は、何も残さない', () => {
    const yielded: LifeRecord = {
      type: 'yielded',
      sibling: 'あき',
      milestone: 5,
      to: [],
    };
    expect(room([chose(5, '残らない'), yielded], 10)[0]?.shelf).toEqual([]);
  });

  it('棚がいっぱいになると、古い品から思い出の箱に入る', () => {
    const records = ([5, 10, 15, 18, 22, 30] as const).map((age) => chose(age));
    const [mine] = room(records, 45);
    expect(mine?.shelf).toHaveLength(SHELF);
    expect(mine?.box.map(({ milestone }) => milestone)).toEqual([5]);
  });
});
