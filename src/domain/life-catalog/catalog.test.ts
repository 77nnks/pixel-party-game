import { describe, expect, it } from 'vitest';
import { MILESTONES } from '../shared/types.ts';
import { lifeCatalog } from './catalog.ts';

const { families, goals, scenes } = lifeCatalog;
const choices = scenes.flatMap((scene) =>
  scene.choices.map((choice) => ({ scene, choice })),
);
const paths = choices.flatMap(({ choice }) =>
  choice.claim ? [choice, choice.claim.otherwise] : [choice],
);
const at = (milestone: number) =>
  scenes.filter((scene) => scene.milestone === milestone);

describe('場面の決まりごと', () => {
  it('場面と選択肢の印が重ならない', () => {
    expect(new Set(scenes.map(({ id }) => id)).size).toBe(scenes.length);
    for (const scene of scenes) {
      const ids = scene.choices.map(({ id }) => id);
      expect(new Set(ids).size, scene.id).toBe(ids.length);
    }
  });

  it('どの場面にも、得意も家の力もいらない道が2つ以上ある', () => {
    for (const scene of scenes) {
      const free = scene.choices.filter(
        ({ requires, claim }) => !requires && !claim,
      );
      expect(free.length, scene.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('選ぶ前に起きそうなことが見え、数字は書かれていない', () => {
    for (const { scene, choice } of choices) {
      expect(choice.hints.length, scene.id).toBeGreaterThan(0);
      expect(choice.hints.join(''), scene.id).not.toMatch(/[0-9０-９%％]/);
    }
  });

  it('どの道にも、その後が2つ以上あり、よい結果が含まれる', () => {
    for (const { label, aftermaths } of paths) {
      expect(aftermaths.length, label).toBeGreaterThanOrEqual(2);
      expect(
        aftermaths.some(({ tone }) => tone === 'good'),
        label,
      ).toBe(true);
    }
  });

  it('家の力を望む場面には、ゆずる道もある', () => {
    for (const scene of scenes.filter((s) => s.choices.some((c) => c.claim))) {
      expect(
        scene.choices.some(({ yields }) => yields),
        scene.id,
      ).toBe(true);
    }
  });
});

describe('一生のつながり', () => {
  it('どの節目でも、3人に違う場面か、家族の場面を届けられる', () => {
    for (const milestone of MILESTONES) {
      const family = at(milestone).some((scene) => scene.family);
      const own = at(milestone).filter(
        (scene) => !scene.family && !scene.followsMemory,
      );
      expect(family || own.length >= 3, `${milestone}歳`).toBe(true);
    }
  });

  it('連続する2つの節目のどちらかに、家族の場面がある', () => {
    const family = MILESTONES.map((m) => at(m).some((scene) => scene.family));
    for (let i = 1; i < family.length; i += 1) {
      expect(family[i - 1] || family[i], `${MILESTONES[i]}歳`).toBe(true);
    }
  });

  it('5歳の思い出には、3人が同じ思い出を持っても届くだけの続きがある', () => {
    const childhood = at(5)
      .flatMap((scene) => scene.choices)
      .flatMap((choice) =>
        choice.claim ? [choice, choice.claim.otherwise] : [choice],
      )
      .flatMap(({ memory }) => memory ?? []);
    for (const memory of new Set(childhood)) {
      const sequels = scenes.filter((s) => s.followsMemory === memory);
      expect(sequels.length, memory).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('家族と目標', () => {
  it('家族は2種類、目標は6つある', () => {
    expect(families).toHaveLength(2);
    expect(goals).toHaveLength(6);
  });

  it('目標の中心になる柱は、5つともそろっている', () => {
    expect(new Set(goals.map(({ pillar }) => pillar)).size).toBe(5);
  });
});
