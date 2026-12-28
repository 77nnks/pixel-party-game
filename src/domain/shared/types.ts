/** 節目の年齢。全員が同時に迎える。 */
export const MILESTONES = [5, 10, 15, 18, 22, 30, 45, 65] as const;
export type Milestone = (typeof MILESTONES)[number];

/** 1つの対戦の中で、きょうだいを見分ける値。 */
export type SiblingId = string;

/** 0以上1未満の数を返す。偶然は必ずドメインの外から渡す。 */
export type Random = () => number;

/** 順位。いちばん良い人から並べる。同じ順位は残さない。 */
export type Ranking = readonly SiblingId[];
