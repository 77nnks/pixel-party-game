import type { Random } from '../shared/types.ts';

// どちらの遊び方も大きい記録ほど上位。時刻は端末内で同じ基準・単位で測る。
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
