import { characters } from './characters.ts';
import { episodes } from './episodes/index.ts';
import { families } from './families.ts';
import { goals } from './goals.ts';
import { familyScenes } from './scenes/family-scenes.ts';
import { memoryScenes } from './scenes/memory-scenes.ts';
import { ownScenes } from './scenes/own-scenes.ts';
import type { LifeCatalog } from './types.ts';

/** 最初の試作の人生カタログ。 */
export const lifeCatalog: LifeCatalog = {
  families,
  goals,
  scenes: [
    ...familyScenes,
    ...ownScenes,
    ...memoryScenes,
    ...episodes.map(({ scene }) => scene),
  ],
  characters,
};
