import { expect, it } from 'vitest';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { choiceAxes } from '../life-catalog/choice-axes.ts';
import { countAxes } from './axes.ts';

it('人生カタログの全場面の全選択肢に軸の印がある', () => {
  for (const scene of lifeCatalog.scenes) {
    for (const choice of scene.choices) {
      expect(
        choiceAxes[scene.id]?.[choice.id],
        scene.id + '/' + choice.id,
      ).toBeDefined();
    }
  }
});

it('自分で選んだ軸は同数でも最後を採り、空の軸だけおまかせで補う', () => {
  expect(
    countAxes([
      { sceneId: 'lesson-10', choiceId: 'swim', manual: true },
      { sceneId: 'body-45', choiceId: 'family', manual: true },
      { sceneId: 'travel-22', choiceId: 'go', manual: false },
      { sceneId: 'club-15', choiceId: 'band', manual: false },
      { sceneId: 'club-15', choiceId: 'science', manual: false },
    ]),
  ).toEqual(['見きわめる', 'まわりの人', '気持ち']);
  expect(countAxes([])).toEqual(['見きわめる', '自分の夢', '理屈']);
});
