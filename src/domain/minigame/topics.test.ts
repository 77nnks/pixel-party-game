import { expect, it } from 'vitest';
import { MILESTONES } from '../shared/types.ts';
import { chooseTopic, TOPICS } from './topics.ts';

it.each(MILESTONES)(
  '%i歳では違う遊び方を優先し、一巡したらまた選べる',
  (age) => {
    const first = chooseTopic(age, [], () => 0);
    const second = chooseTopic(age, [first.name], () => 0);
    expect(first.milestone).toBe(age);
    expect(second.milestone).toBe(age);
    expect(second.kind).not.toBe(first.kind);
    expect(chooseTopic(age, [second.name], () => 0.99)).toEqual(first);
    expect(chooseTopic(age, [first.name, second.name], () => 0.99)).toEqual(
      second,
    );
  },
);

it('該当する年齢がなければ知らせる', () => {
  expect(() =>
    chooseTopic(
      5,
      [],
      () => 0,
      TOPICS.filter((t) => t.milestone !== 5),
    ),
  ).toThrow();
});
