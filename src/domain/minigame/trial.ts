import type { Random } from '../shared/types.ts';
import { TOPICS, type Topic } from './topics.ts';

/** 試練の易しさ。得意が育つほど易しく、進んだ段階ほど難しい（仮）。仕様035。 */
export const easeOf = (skill: number, stage: number): number =>
  Math.max(0, skill - stage);

/** 成功に必要な記録（仮）。大きいほど難しい。 */
export function passMark(kind: Topic['kind'], ease: number): number {
  switch (kind) {
    case 'memory':
      return ease < 2 ? 3 : ease < 5 ? 2 : 1;
    case 'find':
      return -(3000 + 500 * Math.min(ease, 10));
    case 'stop':
      return -(300 + 100 * Math.min(ease, 7));
  }
}

export const kindOf = (topic: string): Topic['kind'] =>
  TOPICS.find(({ name }) => name === topic)?.kind ?? 'stop';

/** 遊ばない人が成功する割合（仮）。 */
export const passRate = (ease: number): number =>
  Math.min(0.95, 0.45 + 0.1 * ease);

/** 割合に合わせて、成功か失敗の記録を作る。 */
export const trialScore = (mark: number, ease: number, random: Random) =>
  random() < passRate(ease) ? mark : mark - 1;
