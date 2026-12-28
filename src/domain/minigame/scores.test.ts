import { expect, it } from 'vitest';
import { stopScore, memoryScore, createQuestion } from './scores.ts';

it('止めるでは早さと遅さを同じ差で比べ、未入力はどの押下よりも下になる', () => {
  expect(stopScore(10000, 9800)).toBe(stopScore(10000, 10200));
  expect(stopScore(10000, 10000)).toBeGreaterThan(stopScore(10000, 9800));
  expect(stopScore(10000, 0)).toBeGreaterThan(stopScore(10000, null));
});

it('覚えるでは各問の候補から偶然で正解を選び、対応する答えを数える', () => {
  const draws = [0.99, 0, 0.5];
  const question = createQuestion(
    [
      ['○', '△'],
      ['○', '×'],
      ['△', '×'],
    ],
    () => draws.shift() ?? 0,
  );
  expect(question).toEqual(['△', '○', '×']);
  expect(memoryScore(question, ['△', '○', '×'])).toBe(3);
  expect(memoryScore(question, ['○', '△', '×'])).toBe(1);
  expect(memoryScore(question, ['△'])).toBe(1);
  expect(memoryScore(question, [])).toBe(0);
  expect(() => createQuestion([[]], () => 0)).toThrow();
});
