import { LIFE_PILLARS, type LifePillar } from '../domain/life-catalog/types.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { LifeResult } from './results.ts';

/** 結果発表の1段。柱、夢、順位の順に見せる。仕様021。 */
export type CeremonyStep = LifePillar | 'dream' | 'rank';
export const CEREMONY: readonly CeremonyStep[] = [
  ...LIFE_PILLARS,
  'dream',
  'rank',
];

export interface CeremonyRow {
  readonly id: SiblingId;
  /** 見せた分だけの点。見せた順に並ぶ。 */
  readonly parts: readonly {
    readonly step: CeremonyStep;
    readonly points: number;
  }[];
  readonly total: number;
  /** 最後の段までは、わからない。 */
  readonly rank: number | null;
}

/** 段まで進んだときの、全員の点。atは0から数える。 */
export const ceremonyAt = (
  results: readonly LifeResult[],
  at: number,
): CeremonyRow[] => {
  const shown = CEREMONY.slice(0, at + 1);
  return results.map(({ id, pillars, dream, rank }) => {
    const parts = shown.flatMap((step) =>
      step === 'rank'
        ? []
        : [{ step, points: step === 'dream' ? dream : pillars[step] }],
    );
    return {
      id,
      parts,
      total: parts.reduce((sum, { points }) => sum + points, 0),
      rank: shown.includes('rank') ? rank : null,
    };
  });
};
