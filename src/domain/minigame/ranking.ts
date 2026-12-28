import type { Random, Ranking, SiblingId } from '../shared/types.ts';

type Scores = ReadonlyMap<SiblingId, number>;
export type RoundResult =
  | { kind: 'final'; ranking: Ranking }
  | { kind: 'replay'; groups: readonly (readonly SiblingId[])[] };

// 同じ乱数列なら、どの端末でも到着順に関係なく同じ人を引くようにする。
function scoreGroups(scores: Scores): SiblingId[][] {
  const groups = new Map<number, SiblingId[]>();
  for (const [id, score] of scores) {
    const group = groups.get(score);
    if (group) group.push(id);
    else groups.set(score, [id]);
  }
  return [...groups].sort(([a], [b]) => b - a).map(([, ids]) => ids.sort());
}

export function rank(scores: Scores): RoundResult {
  const groups = scoreGroups(scores);
  const ties = groups.filter((group) => group.length > 1);
  return ties.length
    ? { kind: 'replay', groups: ties }
    : { kind: 'final', ranking: groups.flat() };
}

/** 初回の同点の組ごとに再戦の記録を比べ、残った同点だけを抽選する。 */
export function finishReplay(
  first: Scores,
  replay: Scores,
  random: Random,
): Ranking {
  return scoreGroups(first).flatMap((group) => {
    if (group.length === 1) return group;
    const scores = new Map<SiblingId, number>();
    for (const id of group) {
      const score = replay.get(id);
      if (score === undefined) throw new Error('再戦の記録が不足しています');
      scores.set(id, score);
    }
    return scoreGroups(scores).flatMap((tied) => {
      const order: SiblingId[] = [];
      while (tied.length > 1)
        order.unshift(...tied.splice(Math.floor(random() * tied.length), 1));
      return tied.concat(order);
    });
  });
}
