import { NO_RECORD } from './contest.ts';
import type { Random } from '../shared/types.ts';

// どの遊び方も大きい記録ほど上位。時刻は端末内で同じ基準・単位で測る。
export function stopScore(target: number, pressed: number | null): number {
  return pressed === null ? -Infinity : -Math.abs(pressed - target);
}

/** 各位置の候補から、覚える品物や記号などの識別子を一つずつ選ぶ。 */
export function createQuestion(
  options: readonly (readonly string[])[],
  random: Random,
): readonly string[] {
  return options.map((items) => {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) throw new Error('問題の候補がありません');
    return item;
  });
}

export function memoryScore(
  question: readonly string[],
  answers: readonly (string | null)[],
): number {
  return question.filter((expected, index) => expected === answers[index])
    .length;
}

// 仮。誤答は記録だけに1秒ずつ加算。保存時の「記録なし」は成功に使わない。
export function findScore(elapsed: number | null, mistakes: number): number {
  return elapsed === null
    ? -Infinity
    : Math.max(NO_RECORD + 1, -(Math.round(elapsed) + 1000 * mistakes));
}

export function createSearch(size: number, random: Random) {
  const answer = Math.floor(random() * size);
  let mistakes = 0;
  return {
    answer,
    select(index: number, elapsed: number) {
      if (index === answer) return findScore(elapsed, mistakes);
      if (Number.isInteger(index) && index >= 0 && index < size) mistakes++;
      return undefined;
    },
    get mistakes() {
      return mistakes;
    },
  };
}
