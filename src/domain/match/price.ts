import {
  LIFE_PILLARS,
  type LifePillar,
  type Path,
} from '../life-catalog/types.ts';

/** 1つを大事にすると、手が回らなくなる柱（仮）。どの柱も1回ずつ出てくる。仕様023。 */
const NEGLECTS: Readonly<Record<LifePillar, LifePillar>> = {
  work: 'love',
  love: 'money',
  money: 'siblings',
  siblings: 'freeTime',
  freeTime: 'work',
};
/** 平均してこれより多く上がる道には、代わりに下がるものがある（仮）。 */
const WORTH = 2;
const PRICE = -1;

const averageOf = ({ aftermaths }: Path, pillar: LifePillar): number =>
  aftermaths.reduce((sum, { pillars }) => sum + (pillars[pillar] ?? 0), 0) /
  aftermaths.length;

/** その道で、いちばん伸びそうな柱。何も動かなければnull。 */
export const aimOf = (path: Path): LifePillar | null => {
  const [best] = [...LIFE_PILLARS].sort(
    (a, b) => averageOf(path, b) - averageOf(path, a),
  );
  return best && averageOf(path, best) > 0 ? best : null;
};

/** その道を選ぶと、代わりに下がる柱。なければ空。 */
export function priceOf(path: Path): Partial<Record<LifePillar, number>> {
  const whole = LIFE_PILLARS.reduce(
    (sum, pillar) => sum + averageOf(path, pillar),
    0,
  );
  const aim = aimOf(path);
  if (!aim || whole < WORTH) return {};
  // もう下がるものがある道には、足さない。
  if (LIFE_PILLARS.some((pillar) => averageOf(path, pillar) < 0)) return {};
  let neglected = NEGLECTS[aim];
  while (averageOf(path, neglected) > 0 && neglected !== aim) {
    neglected = NEGLECTS[neglected];
  }
  return neglected === aim ? {} : { [neglected]: PRICE };
}

/** 選ぶ前に見せる、伸びそうな柱と、下がりそうな柱。 */
export const swayOf = (
  path: Path,
): { readonly up: LifePillar | null; readonly down: readonly LifePillar[] } => {
  const price = priceOf(path);
  return {
    up: aimOf(path),
    down: LIFE_PILLARS.filter(
      (pillar) => averageOf(path, pillar) + (price[pillar] ?? 0) < 0,
    ),
  };
};
