import { expect, it } from 'vitest';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { CHILDHOODS, ENDINGS, FEATS } from './nicknames.ts';

const at = (milestone: number, isFamily: boolean) =>
  lifeCatalog.scenes.filter(
    (scene) =>
      scene.milestone === milestone && Boolean(scene.family) === isFamily,
  );

it('5歳と65歳の家族の場面には、選び方ごとの二つ名の材料がある', () => {
  for (const { id, choices } of at(5, true)) {
    for (const choice of choices) {
      expect(CHILDHOODS[id]?.[choice.id], id).toBeTruthy();
    }
  }
  for (const { id, choices } of at(65, true)) {
    for (const choice of choices) {
      for (const { tone } of choice.aftermaths) {
        expect(ENDINGS[id]?.[choice.id]?.[tone], `${id}/${tone}`).toBeTruthy();
      }
    }
  }
});

it('途中の場面にも、二つ名の材料がある', () => {
  const others = lifeCatalog.scenes.filter(
    ({ id, milestone }) => milestone < 65 && !(id in CHILDHOODS),
  );
  for (const { id } of others) expect(FEATS[id], id).toBeTruthy();
  for (const name of Object.values(FEATS)) {
    expect(name.length, name).toBeLessThanOrEqual(6);
  }
});
