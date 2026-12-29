import { choiceAxes } from '../life-catalog/choice-axes.ts';
import type { Axes, Marks } from '../life-catalog/choice-marks.ts';

export interface AxisChoice {
  readonly sceneId: string;
  readonly choiceId: string;
  readonly manual: boolean;
}

/** 起きた順に数える。おまかせも含めて印がない軸の既定値は仮。 */
export function countAxes(choices: readonly AxisChoice[]): Axes {
  function decide<T extends string>(
    pick: (marks: Marks) => T | null,
    fallback: T,
  ): T {
    const manual: T[] = [];
    const auto: T[] = [];
    for (const choice of choices) {
      const marks = choiceAxes[choice.sceneId]?.[choice.choiceId];
      if (!marks) continue;
      const mark = pick(marks);
      if (mark != null) (choice.manual ? manual : auto).push(mark);
    }
    const votes = manual.length ? manual : auto;
    const last = votes.at(-1);
    if (!last) return fallback;
    return votes.filter((v) => v === last).length * 2 >= votes.length
      ? last
      : (votes.find((v) => v !== last) ?? fallback);
  }
  return [
    decide((m) => m[0], '見きわめる'),
    decide((m) => m[1], '自分の夢'),
    decide((m) => m[2], '理屈'),
  ];
}
