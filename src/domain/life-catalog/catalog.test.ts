import { describe, expect, it } from 'vitest';
import { ENTRANCES } from '../match/board.ts';
import { MILESTONES } from '../shared/types.ts';
import { SKILLS } from './types.ts';
import { lifeCatalog } from './catalog.ts';

const { directions, dreams, families, scenes } = lifeCatalog;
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
  it('家の力は持ち越せるので、場面の文章で人数を決めつけない', () => {
    for (const scene of scenes.filter((s) => s.family && s.milestone > 5)) {
      expect(scene.title + (scene.text ?? ''), scene.id).not.toMatch(
        /(ひとり|1人)(分|だけ)/,
      );
    }
  });

  it('どの節目でも、4人に違う場面か、家族の場面を届けられる', () => {
    for (const milestone of MILESTONES) {
      const family = at(milestone).some((scene) => scene.family);
      // 15歳と22歳では、4人のうち1人以上に、5歳の思い出の続きが届く。
      const own = at(milestone).filter(
        (scene) => !scene.family && !scene.followsMemory,
      );
      const needed = milestone === 15 || milestone === 22 ? 3 : 4;
      expect(family || own.length >= needed, `${milestone}歳`).toBe(true);
    }
  });

  it('連続する2つの節目のどちらかに、家族の場面がある', () => {
    const family = MILESTONES.map((m) => at(m).some((scene) => scene.family));
    for (let i = 1; i < family.length; i += 1) {
      expect(family[i - 1] || family[i], `${MILESTONES[i]}歳`).toBe(true);
    }
  });

  it('5歳の思い出には、4人が同じ思い出を持っても、大人になってから届くだけの続きがある', () => {
    const childhood = at(5)
      .flatMap((scene) => scene.choices)
      .flatMap((choice) =>
        choice.claim ? [choice, choice.claim.otherwise] : [choice],
      )
      .flatMap(({ memory }) => memory ?? []);
    for (const memory of new Set(childhood)) {
      const sequels = scenes.filter(
        (s) => s.followsMemory === memory && s.milestone >= 22,
      );
      // ケーキを食べられるのは、家の力の分だけ。
      const most = memory === 'cake-ate' ? 1 : 4;
      expect(sequels.length, memory).toBeGreaterThanOrEqual(most);
    }
  });
});

describe('家族と進路', () => {
  it('家族は6種類、方向は5つ、夢は方向ごとに2つある', () => {
    expect(families).toHaveLength(6);
    expect(directions.map(({ skill }) => skill)).toEqual([...SKILLS]);
    for (const skill of SKILLS) {
      expect(dreams.filter((each) => each.skill === skill)).toHaveLength(2);
    }
  });

  it('夢の目的地は、続けて同じ場所にならない', () => {
    for (const dream of dreams) {
      const direction = directions.find(({ skill }) => skill === dream.skill);
      const places = [...(direction?.places ?? []), ...dream.places];
      places.forEach((place, i) => {
        expect(place, dream.id).not.toBe(places[i - 1]);
      });
      expect(dream.places[0]).not.toBe(dream.places[1]);
    }
  });

  it('どの夢も、4つの段階まで給料が決まっていて、いちばん上がいちばん高い', () => {
    for (const { id, pay } of dreams) {
      expect(pay.amounts, id).toHaveLength(5);
      const averages = pay.amounts.map(
        (each) => each.reduce((sum, amount) => sum + amount, 0) / each.length,
      );
      expect(averages.at(-1), id).toBe(Math.max(...averages));
    }
  });

  it('15の場所のどこにも、出来事がある', () => {
    for (const place of ENTRANCES.keys()) {
      expect(
        scenes.some((scene) => scene.place === place),
        place,
      ).toBe(true);
    }
  });
});
