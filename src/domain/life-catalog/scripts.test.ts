import { describe, expect, it } from 'vitest';
import { lifeCatalog } from './catalog.ts';
import { scripts } from './scripts.ts';

const { scenes } = lifeCatalog;

describe('台本', () => {
  it('すべての場面に1つずつあり、余りがない', () => {
    expect(Object.keys(scripts).sort()).toEqual(
      scenes.map(({ id }) => id).sort(),
    );
  });

  it.each(scenes)('$id: 出来事が3つ以上あってから選ぶ', ({ id, family }) => {
    const script = scripts[id];
    expect(script?.lines.length).toBeGreaterThanOrEqual(3);
    expect(script?.when).toBeTruthy();
    if (family) {
      const speakers = script?.lines.map(({ who }) => who);
      expect(speakers).not.toContain('me');
      expect(speakers).not.toContain('sibling');
    }
  });

  it('画面の1行に収まり、次へ押すたびに読みきれる', () => {
    for (const { lines, ask, better, worse } of Object.values(scripts)) {
      for (const text of [...lines.map((line) => line.text), ask]) {
        expect(text.length, text).toBeLessThanOrEqual(40);
      }
      for (const text of [better, worse]) {
        expect(text.length, text).toBeLessThanOrEqual(45);
      }
    }
  });

  it('家の力は持ち越せるので、人数を決めつけない', () => {
    for (const { id } of scenes.filter((s) => s.family && s.milestone > 5)) {
      const words = scripts[id]?.lines.map(({ text }) => text).join('');
      expect(words, id).not.toMatch(/(ひとり|1人)(分|だけ)/);
    }
  });
});
