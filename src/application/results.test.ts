import { expect, it } from 'vitest';
import { begin, contextOf } from '../../tests/match-fixture.ts';
import { resultsOf } from './results.ts';

it('結果も対戦開始時の人生カタログで目標の達成度を計算する', () => {
  const { catalog } = contextOf();
  const goals = catalog.goals.map((goal) => ({ ...goal, id: '別-' + goal.id }));
  const custom = { ...catalog, goals };
  const state = begin(2, contextOf(custom));
  const siblings = state.siblings.map((s) => ({
    ...s,
    goalId: s.goalCandidates[0] ?? '',
  }));
  expect(resultsOf(state, custom)).toBeNull();
  const results = resultsOf(
    { ...state, siblings, phase: { kind: 'finished' } },
    custom,
  );
  expect(results?.map((r) => r.goalId)).toEqual(siblings.map((s) => s.goalId));
});
