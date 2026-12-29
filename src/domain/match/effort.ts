import type { Aftermath, LifePillar, Path } from '../life-catalog/types.ts';

/** 選んだ道に、堅実に進むか、全力で挑むか。仕様023。 */
export type Effort = 'steady' | 'all';

/** 全力で挑んだときに、中心の柱が余分に動く段階（仮）。 */
export const ALL_OUT = {
  up: 3,
  fail: -2,
  /** 65歳では、上がり下がりがさらに大きくなる。 */
  finale: 2,
} as const;

/** 失敗する割合を、20回のうち何回かで表す（仮）。得意が育つほど減る。 */
const FAIL = { base: 8, perSkill: 1, maxSkill: 2 } as const;
export const failChance = (skill: number): number =>
  (FAIL.base - FAIL.perSkill * Math.min(FAIL.maxSkill, skill)) / 20;

/** ルーレットの1切れ。shareは全体に占める割合。 */
export interface Slice {
  readonly kind: 'great' | 'good' | 'fail';
  readonly share: number;
}

export interface Wheel {
  readonly slices: readonly Slice[];
  readonly landed: Slice['kind'];
}

export const weightOf = ({ tone }: Aftermath, skill: number): number =>
  tone === 'good' ? 1 + skill : 1;

/** 全力で挑んだときの、結果の起きやすさを円に並べる。堅実に進むときは回さない。 */
export function wheelOf(
  { aftermaths }: Pick<Path, 'aftermaths'>,
  skill: number,
  fail: number | null,
  landed: Slice['kind'],
): Wheel | null {
  const whole = aftermaths.reduce(
    (sum, each) => sum + weightOf(each, skill),
    0,
  );
  if (fail === null) return null;
  const rest = 1 - fail;
  const slices = (['good', 'soso', 'bad'] as const).flatMap((tone): Slice[] => {
    const weight = aftermaths
      .filter((each) => each.tone === tone)
      .reduce((sum, each) => sum + weightOf(each, skill), 0);
    if (weight === 0) return [];
    const kind = tone === 'good' ? 'great' : 'good';
    return [{ kind, share: (weight / whole) * rest }];
  });
  // 全力のときは、「よい」が大成功、ほかは成功になる。
  const merged = slices.reduce<Slice[]>((all, slice) => {
    const same = all.find(({ kind }) => kind === slice.kind);
    return same
      ? all.map((each) =>
          each === same ? { ...each, share: each.share + slice.share } : each,
        )
      : [...all, slice];
  }, []);
  return {
    slices: fail > 0 ? [...merged, { kind: 'fail', share: fail }] : merged,
    landed,
  };
}

const biggest = ({ pillars }: Aftermath): LifePillar | undefined =>
  (Object.entries(pillars) as [LifePillar, number][]).sort(
    ([, a], [, b]) => Math.abs(b) - Math.abs(a),
  )[0]?.[0];

/** その場面で中心になる柱。起きたことに柱がなければ、同じ道のほかの結果から決める。 */
export const centralPillar = (path: Path, aftermath: Aftermath): LifePillar =>
  aftermath.trouble?.pillar ??
  biggest(aftermath) ??
  path.aftermaths.map(biggest).find((pillar) => pillar !== undefined) ??
  'freeTime';
