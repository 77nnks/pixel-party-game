import { expect, it } from 'vitest';
import { begin } from '../../tests/match-fixture.ts';
import type { LifePath } from '../domain/match/life-path.ts';
import { resultsOf } from './results.ts';

it('夢の段階の点を足して、順位を決める', () => {
  const state = begin(2);
  expect(resultsOf(state)).toBeNull();
  const paths: readonly LifePath[] = [
    { skill: 'craft', dream: 'architect', stage: 2, encores: 0 },
    { skill: 'body', dream: 'climber', stage: 4, encores: 1 },
  ];
  const siblings = state.siblings.map((sibling, i) => ({
    ...sibling,
    path: paths[i] ?? null,
  }));
  const results = resultsOf({
    ...state,
    siblings,
    phase: { kind: 'finished' },
  });
  expect(results?.map(({ path, rank, dream }) => [path, rank, dream])).toEqual([
    [paths[0], 2, 6],
    [paths[1], 1, 15],
  ]);
});
