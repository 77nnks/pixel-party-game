import { NO_RECORD, record, startContest } from './contest.ts';
import { findScore } from './scores.ts';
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

it('押し間違いを加算した成功記録は保存後も時間切れより上位', () => {
  expect(findScore(14999, 2)).toBe(-16999);
  const first = record(
    startContest('虫とり', ['a', 'b']),
    'a',
    findScore(null, 0),
    () => 0,
  );
  expect(first.contest.scores.a).toBe(NO_RECORD);
  expect(
    record(first.contest, 'b', findScore(14999, 1000), () => 0).ranking,
  ).toEqual(['b', 'a']);
});
