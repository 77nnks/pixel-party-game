import { describe, expect, it } from 'vitest';
import type { Task } from '../match/view.ts';
import { deadlineFor, graceOf, limitOf } from './time.ts';

const task = (kind: string) => ({ kind }) as Task;

describe('選ぶ時間', () => {
  it.each([
    ['choosePath', 120],
    ['chooseScene', 120],
    ['love', 120],
    ['reconsider', 60],
    ['askForHelp', 60],
    ['answerRequests', 60],
    ['playMinigame', 60],
    ['cheerLove', 10],
  ])('%sは%i秒', (kind, seconds) => {
    expect(limitOf(task(kind))).toBe(seconds * 1000);
  });

  it('することがないときは、数えない', () => {
    expect(limitOf(task('wait'))).toBeNull();
    expect(limitOf(task('finished'))).toBeNull();
  });

  it('応援は、ほかより早く数え始める', () => {
    expect(graceOf(task('cheerLove'))).toBeLessThan(graceOf(task('love')));
  });
});

it.each([29999, 30000, 30001])(
  '恋の応援で%iミリ秒後に表示されても40秒以内に決まる',
  (delay) => {
    const given = 1234;
    expect(deadlineFor(task('cheerLove'), given, given + delay)).toBe(
      given + Math.min(delay, 30000) + 10000,
    );
  },
);
