import type { Random, Ranking, SiblingId } from '../shared/types.ts';
import { finishReplay, rank } from './ranking.ts';

/** 記録なし。時間切れのときに使う。保存できるよう、有限の数にする。 */
export const NO_RECORD = -1_000_000;

type Scores = Readonly<Record<SiblingId, number>>;

/** 1つの題材で順位を決めるまで。同点の人だけ、もう1回だけ行う。 */
export interface Contest {
  /** 題材の名前。 */
  readonly topic: string;
  readonly players: readonly SiblingId[];
  readonly scores: Scores;
  /** 再戦をする人。1回目のうちは空。 */
  readonly tied: readonly SiblingId[];
  readonly replays: Scores;
}

export const startContest = (
  topic: string,
  players: readonly SiblingId[],
): Contest => ({ topic, players, scores: {}, tied: [], replays: {} });

/** 今、記録を出す人。 */
export const awaited = ({
  players,
  scores,
  tied,
  replays,
}: Contest): SiblingId[] =>
  tied.length > 0
    ? tied.filter((id) => !Object.hasOwn(replays, id))
    : players.filter((id) => !Object.hasOwn(scores, id));

/** 記録を1つ受け取る。全員分がそろうと、順位か、再戦になる。 */
export function record(
  contest: Contest,
  id: SiblingId,
  score: number,
  random: Random,
): { readonly contest: Contest; readonly ranking: Ranking | null } {
  const kept = Number.isFinite(score) ? score : NO_RECORD;
  const isReplay = contest.tied.length > 0;
  const next: Contest = isReplay
    ? { ...contest, replays: { ...contest.replays, [id]: kept } }
    : { ...contest, scores: { ...contest.scores, [id]: kept } };
  if (awaited(next).length > 0) return { contest: next, ranking: null };

  const scores = new Map(Object.entries(next.scores));
  if (isReplay) {
    const replays = new Map(Object.entries(next.replays));
    return { contest: next, ranking: finishReplay(scores, replays, random) };
  }
  const result = rank(scores);
  return result.kind === 'final'
    ? { contest: next, ranking: result.ranking }
    : { contest: { ...next, tied: result.groups.flat() }, ranking: null };
}
