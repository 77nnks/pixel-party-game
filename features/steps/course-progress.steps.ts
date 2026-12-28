import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { CourseProgress } from '../../src/domain/course/course-progress.ts';

interface CourseWorld extends World {
  progress: CourseProgress;
  error: unknown;
}

Given(
  'ゴールまで {int} マスのコースのスタートにいる',
  function (this: CourseWorld, length: number) {
    this.progress = CourseProgress.start(length);
  },
);

When('{int} マス進む', function (this: CourseWorld, steps: number) {
  try {
    this.progress = this.progress.advance(steps);
  } catch (error) {
    this.error = error;
  }
});

Then(
  'スタートから {int} マス目にいる',
  function (this: CourseWorld, position: number) {
    assert.equal(this.progress.position, position);
  },
);

Then('まだゴールしていない', function (this: CourseWorld) {
  assert.equal(this.progress.hasReachedGoal, false);
});

Then('ゴールしている', function (this: CourseWorld) {
  assert.equal(this.progress.hasReachedGoal, true);
});

Then('進めない', function (this: CourseWorld) {
  assert.ok(this.error instanceof RangeError);
});
