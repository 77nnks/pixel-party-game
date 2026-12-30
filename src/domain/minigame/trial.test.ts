import { describe, expect, it } from 'vitest';
import { easeOf, passMark, passRate, trialScore } from './trial.ts';

const eases = Array.from({ length: 12 }, (_, i) => i);

describe('試練', () => {
  it('得意が育つほど易しく、段階が進むほど難しい', () => {
    expect(easeOf(4, 1)).toBe(3);
    expect(easeOf(4, 3)).toBe(1);
    expect(easeOf(0, 3)).toBe(0);
  });

  it.each(['memory', 'find', 'stop'] as const)(
    '%s の条件は、易しくなるほど緩くなり、厳しくはならない',
    (kind) => {
      const marks = eases.map((ease) => passMark(kind, ease));

      expect(marks).toEqual([...marks].sort((a, b) => b - a));
      expect(marks.at(-1)).toBeLessThan(marks[0] ?? 0);
    },
  );

  it('遊ばない人は、得意に応じた割合で成功する', () => {
    expect(passRate(0)).toBeCloseTo(0.45);
    expect(passRate(3)).toBeCloseTo(0.75);
    expect(passRate(20)).toBe(0.95);
  });

  it('割合に合わせて、条件に届く記録か、届かない記録になる', () => {
    expect(trialScore(3, 0, () => 0.4)).toBe(3);
    expect(trialScore(3, 0, () => 0.5)).toBeLessThan(3);
  });
});
