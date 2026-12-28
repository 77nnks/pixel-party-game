import { describe, expect, it } from 'vitest';
import {
  addMatch,
  type PastMatch,
  readMatches,
  removeMatch,
} from './past-matches.ts';

const match: PastMatch = { version: 1, lives: [] };

describe('前回までの記録', () => {
  it('新しいものが先頭で、10回分だけ残る', () => {
    const old = Array.from({ length: 10 }, () => ({ ...match }));
    const kept = addMatch(old, match);
    expect(kept).toHaveLength(10);
    expect(kept[0]).toBe(match);
  });

  it('選んだ1つだけを消す', () => {
    const [a, b] = [{ ...match }, { ...match }];
    const left = removeMatch([a, b], 0);
    expect(left).toHaveLength(1);
    expect(left[0]).toBe(b);
  });

  it.each([null, '', '{', '{}', '[1, {"version": 9, "lives": []}]'])(
    '読めない保存 %j は、ないものとして扱う',
    (text) => {
      expect(readMatches(text)).toEqual([]);
    },
  );
});
