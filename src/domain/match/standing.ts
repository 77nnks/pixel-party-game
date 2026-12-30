import type { Milestone, SiblingId } from '../shared/types.ts';
import { scoreLife } from './happiness.ts';
import type { MatchState, Sibling, Standing } from './match-state.ts';

/** 今の全員の点。夢の段階の点も入れる。仕様029、035。 */
export const standingAt = (
  siblings: readonly Sibling[],
  age: Milestone,
  records: number,
): Standing => ({
  age,
  records,
  points: Object.fromEntries(
    siblings.map(({ id, pillars, path }): [SiblingId, number] => [
      id,
      scoreLife(pillars, path?.stage ?? 0).total,
    ]),
  ),
});

/** だれかの点が変わっていたら、残す。ageは、点を変えた操作をした節目。 */
export function keepStanding(state: MatchState, age: Milestone): MatchState {
  const standings = state.standings ?? [];
  const last = standings.at(-1);
  const next = standingAt(state.siblings, age, state.records.length);
  return last &&
    state.siblings.every(({ id }) => last.points[id] === next.points[id])
    ? state
    : { ...state, standings: [...standings, next] };
}
