import {
  LIFE_PILLARS,
  type LifeCatalog,
  type LifeLength,
  type LifePillar,
  type LifePillars,
} from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import type { PlannedUpheaval, Side } from './match-state.ts';

/** 1回の対戦で起きる数（仮）。仕様030。 */
const COUNTS: Readonly<Record<LifeLength, number>> = {
  short: 2,
  normal: 3,
  long: 4,
};
/** 起きることがある節目。始まりの5歳と、結果発表の前の65歳には起きない。 */
const AGES: readonly Milestone[] = [10, 15, 18, 22, 30, 45];

/** 大事件の柱と、きょうだい仲の動き（仮）。 */
export const UPHEAVAL: Readonly<
  Record<
    'success' | 'failure',
    Readonly<
      Record<
        Side,
        {
          readonly pillar: number;
          readonly weakest: number;
          readonly siblings: number;
        }
      >
    >
  >
> = {
  success: {
    join: { pillar: 1, weakest: 0, siblings: 1 },
    slip: { pillar: 3, weakest: 3, siblings: -1 },
  },
  failure: {
    join: { pillar: -2, weakest: 0, siblings: 0 },
    slip: { pillar: -3, weakest: 0, siblings: -1 },
  },
};

/** うまくいくために、力を合わせる必要がある人数。半分以上。 */
export const neededFor = (players: number): number => Math.ceil(players / 2);

/** いつ、何が起きるかを、始めに決めておく。だれにも見せない。 */
export function planUpheavals(
  { upheavals }: Pick<LifeCatalog, 'upheavals'>,
  lifeLength: LifeLength,
  random: Random,
): PlannedUpheaval[] {
  const plan: PlannedUpheaval[] = [];
  while (plan.length < COUNTS[lifeLength]) {
    const open = AGES.flatMap((age) => {
      if (plan.some((each) => each.age === age)) return [];
      const fits = upheavals.filter(
        ({ id, ages }) =>
          ages.includes(age) && !plan.some((each) => each.id === id),
      );
      return fits.length > 0 ? [{ age, fits }] : [];
    });
    const spot = open[Math.floor(random() * open.length)];
    const event = spot?.fits[Math.floor(random() * spot.fits.length)];
    if (!spot || !event) break;
    plan.push({ age: spot.age, id: event.id });
  }
  return plan;
}

export const isSuccess = (
  sides: Readonly<Record<SiblingId, Side>>,
): boolean => {
  const all = Object.values(sides);
  return all.filter((side) => side === 'join').length >= neededFor(all.length);
};

/** 1人に起きる変化。 */
export function upheavalChanges(
  pillars: LifePillars,
  pillar: LifePillar,
  side: Side,
  succeeded: boolean,
): Partial<LifePillars> {
  const { siblings, weakest, ...effect } =
    UPHEAVAL[succeeded ? 'success' : 'failure'][side];
  const low = weakestOf(pillars);
  const changes: Partial<Record<LifePillar, number>> = { siblings };
  changes[pillar] = effect.pillar;
  if (weakest) changes[low] = (changes[low] ?? 0) + weakest;
  return changes;
}

/** きょうだい仲を除いて、いちばん低い柱。 */
const weakestOf = (pillars: LifePillars): LifePillar =>
  LIFE_PILLARS.filter((each) => each !== 'siblings').reduce((low, each) =>
    pillars[each] < pillars[low] ? each : low,
  );
