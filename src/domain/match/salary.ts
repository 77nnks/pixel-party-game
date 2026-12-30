import type { LifeCatalog, LifePillar, Pay } from '../life-catalog/types.ts';
import type { Milestone, Random } from '../shared/types.ts';
import { dreamOf, type LifePath } from './life-path.ts';

type Changes = Partial<Record<LifePillar, number>>;

/** 子どもの、おこづかい。だれでも同じ。 */
const ALLOWANCE: Changes = { money: 1 };
/** 若さが大事な仕事で、年をとると下がる量（仮）。 */
const FADE = 2;

const amountOf = (
  { amounts, fadesFrom }: Pay,
  stage: number,
  age: Milestone,
  random: Random,
): number => {
  const range = amounts[Math.min(stage, amounts.length - 1)] ?? [1];
  const amount = range[Math.floor(random() * range.length)] ?? 1;
  return fadesFrom && age >= fadesFrom ? Math.max(1, amount - FADE) : amount;
};

/** 夢と段階に応じた給料。夢を決めるまでは、おこづかい。仕様035。 */
export function salaryOf(
  path: LifePath | null,
  age: Milestone,
  catalog: Pick<LifeCatalog, 'dreams'>,
  random: Random,
): Changes {
  const dream = dreamOf(path, catalog);
  if (!dream || !path) return ALLOWANCE;
  const { aside } = dream.pay;
  const money = amountOf(dream.pay, path.stage, age, random);
  return {
    money,
    ...(aside && random() < aside.chance && { [aside.pillar]: aside.change }),
  };
}
