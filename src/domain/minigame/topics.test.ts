import { expect, it } from 'vitest';
import { MILESTONES } from '../shared/types.ts';
import { chooseTopic, TOPICS } from './topics.ts';

it('全節目でその年齢の題材が遊べ、使用済みでも候補が尽きない', () => {
  expect(TOPICS.map((t) => t.milestone)).toEqual(MILESTONES);
  for (const age of MILESTONES) {
    const topic = chooseTopic(age, [], () => 0);
    expect(topic.milestone).toBe(age);
    expect(chooseTopic(age, [topic.name], () => 0)).toEqual(topic);
  }
});

it('ほかの年齢を除き、未使用の候補から選ぶ', () => {
  const extra = {
    milestone: 15,
    name: '一夜漬け',
    description: 'ノートを覚えて答える',
    kind: 'memory',
  } as const;
  const topics = [...TOPICS, extra];
  expect(chooseTopic(15, ['定期テスト'], () => 0, topics)).toEqual(extra);
  expect(chooseTopic(15, [], () => 0.99, topics)).toEqual(extra);
  expect(() => chooseTopic(5, [], () => 0, [extra])).toThrow();
});
