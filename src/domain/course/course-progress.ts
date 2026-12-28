const assertPositiveInteger = (value: number, label: string) => {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${label}は1以上の整数にしてください: ${value}`);
  }
};

/** コース上の進み具合を表す値オブジェクト。 */
export class CourseProgress {
  private constructor(
    private readonly length: number,
    readonly position: number,
  ) {}

  static start(length: number): CourseProgress {
    assertPositiveInteger(length, 'コースの長さ');
    return new CourseProgress(length, 0);
  }

  get hasReachedGoal(): boolean {
    return this.position === this.length;
  }

  advance(steps: number): CourseProgress {
    assertPositiveInteger(steps, '進むマス数');
    return new CourseProgress(
      this.length,
      Math.min(this.position + steps, this.length),
    );
  }
}
