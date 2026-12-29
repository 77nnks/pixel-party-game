import { describe, expect, it } from 'vitest';
import {
  begin,
  catalogOf,
  contextOf,
  fullScenes,
} from '../../../tests/match-fixture.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { seededRandom } from '../shared/seeded-random.ts';
import { act } from './action.ts';
import type { MatchState, Side } from './match-state.ts';
import { neededFor, planUpheavals } from './upheaval.ts';
import { viewFor } from './view.ts';

const [upheaval] = lifeCatalog.upheavals;
if (!upheaval) throw new Error('大事件がありません');
const context = contextOf({
  ...catalogOf(fullScenes),
  upheavals: [upheaval],
});
const at = (count = 3): MatchState => ({
  ...begin(count, context),
  milestoneIndex: 1,
  phase: { kind: 'upheaval', upheavalId: upheaval.id, sides: {} },
});
const settle = (sides: readonly Side[]) =>
  sides.reduce(
    (state, side, i) =>
      act(state, state.siblings[i]?.id ?? '', { kind: 'side', side }, context),
    at(sides.length),
  );

describe('大事件の予定', () => {
  it('同じ節目にも、同じ大事件にも重ならず、年齢に合う', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const plan = planUpheavals(lifeCatalog, 'long', seededRandom(seed));
      expect(plan).toHaveLength(4);
      expect(new Set(plan.map(({ age }) => age)).size).toBe(4);
      expect(new Set(plan.map(({ id }) => id)).size).toBe(4);
      for (const { age, id } of plan) {
        const found = lifeCatalog.upheavals.find((each) => each.id === id);
        expect(found?.ages).toContain(age);
      }
    }
  });
});

describe('大事件の決着', () => {
  it('半分以上の人が必要になる', () => {
    expect([2, 3, 4].map(neededFor)).toEqual([1, 2, 2]);
  });

  it('同じ人が、2回は選べない', () => {
    const state = act(at(), 'あき', { kind: 'side', side: 'join' }, context);
    expect(() =>
      act(state, 'あき', { kind: 'side', side: 'slip' }, context),
    ).toThrow('もう決めています');
  });

  it('記録は1つで、起きた節目に残り、次へ進む', () => {
    const state = settle(['join', 'join', 'slip']);
    expect(state.records).toHaveLength(1);
    expect(state.records[0]).toMatchObject({
      type: 'upheaval',
      milestone: 10,
      succeeded: true,
      sides: { あき: 'join', はる: 'join', なつ: 'slip' },
    });
    expect(state.phase.kind).not.toBe('upheaval');
  });

  it('途中の順位にも残る', () => {
    const state = settle(['join', 'join', 'slip']);
    expect(state.standings?.at(-1)).toMatchObject({ age: 10, records: 1 });
  });

  it('前の版の対戦には予定がなくても、続けられる', () => {
    const state = at();
    delete (state as { upheavals?: unknown }).upheavals;
    expect(viewFor(state, 'あき').task.kind).toBe('upheaval');
  });
});
