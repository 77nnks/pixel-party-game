import { LIFE_PILLARS } from '../life-catalog/types.ts';
import type { Milestone, SiblingId } from '../shared/types.ts';
import { pillarPoints } from './happiness.ts';
import type { MatchState, Sibling, Standing } from './match-state.ts';

/** 今の全員の点。人生の目標の点は、結果発表まで入れない。仕様029。 */
export const standingAt = (
  siblings: readonly Sibling[],
  age: Milestone,
  records: number,
): Standing => ({
  age,
  records,
  points: Object.fromEntries(
    siblings.map(({ id, pillars }): [SiblingId, number] => [
      id,
      LIFE_PILLARS.reduce((sum, key) => sum + pillarPoints(pillars[key]), 0),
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
