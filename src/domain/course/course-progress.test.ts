import { describe, expect, it } from 'vitest';
import { CourseProgress } from './course-progress.ts';

describe('CourseProgress', () => {
  it('スタートは0マス目で、ゴールしていない', () => {
    const progress = CourseProgress.start(10);
    expect(progress.position).toBe(0);
    expect(progress.hasReachedGoal).toBe(false);
  });

  it('進んでも元の値は変わらない', () => {
    const start = CourseProgress.start(10);
    expect(start.advance(3).position).toBe(3);
    expect(start.position).toBe(0);
  });

  it.each([10, 11])('残り10マスで%iマス進むとゴールで止まる', (steps) => {
    const progress = CourseProgress.start(10).advance(steps);
    expect(progress.position).toBe(10);
    expect(progress.hasReachedGoal).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN])('%dマスは進めない', (steps) => {
    expect(() => CourseProgress.start(10).advance(steps)).toThrow(RangeError);
  });

  it.each([0, -1, 1.5])('長さ%dのコースは作れない', (length) => {
    expect(() => CourseProgress.start(length)).toThrow(RangeError);
  });
});
