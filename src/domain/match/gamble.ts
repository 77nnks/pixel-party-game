import type { Aftermath, LifePillar, Path } from '../life-catalog/types.ts';

/** 一生に賭けられる回数。仕様017。 */
export const GAMBLES = 3;

/** 好転と悪化で、柱が動く段階（仮）。 */
export const TURN = { better: 3, worse: -1 } as const;
/** 65歳で好転したときに、さらに上がる段階（仮）。 */
export const TURN_FINALE = 2;
export type Turned = keyof typeof TURN;

/** 好転する割合を、10回のうち何回かで表す（仮）。 */
const CHANCE = { base: 3, perSkill: 1, maxSkill: 3, perCheer: 1, max: 8 };

const chanceInTen = (skill: number, cheers: number): number =>
  Math.min(
    CHANCE.max,
    CHANCE.base +
      CHANCE.perSkill * Math.min(CHANCE.maxSkill, skill) +
      CHANCE.perCheer * cheers,
  );

/** 好転する割合。賭けた後に、円の上で見せる。 */
export const oddsOf = (skill: number, cheers: number): number =>
  chanceInTen(skill, cheers) / 10;

/** chanceは、0以上1未満の偶然の値。 */
export const turn = (skill: number, cheers: number, chance: number): Turned =>
  chance * 10 < chanceInTen(skill, cheers) ? 'better' : 'worse';

/** 本人に言葉で見せる見込み。応援が付く前の、得意だけで決まる。 */
export type Outlook = 'faint' | 'fair' | 'bright';

export const outlookOf = (skill: number): Outlook => {
  if (skill === 0) return 'faint';
  return skill < CHANCE.maxSkill ? 'fair' : 'bright';
};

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
