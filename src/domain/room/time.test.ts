import { describe, expect, it } from 'vitest';
import type { Task } from '../match/view.ts';
import { graceOf, limitOf } from './time.ts';

const task = (kind: string) => ({ kind }) as Task;

describe('選ぶ時間', () => {
  it.each([
    ['chooseGoal', 120],
    ['chooseScene', 120],
    ['love', 120],
    ['reconsider', 60],
    ['gamble', 60],
    ['askForHelp', 60],
    ['answerRequests', 60],
    ['playMinigame', 60],
    ['cheer', 10],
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
