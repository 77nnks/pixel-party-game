import { families } from './families.ts';
import { goals } from './goals.ts';
import { familyScenes } from './scenes/family-scenes.ts';
import { memoryScenes } from './scenes/memory-scenes.ts';
import { ownScenes } from './scenes/own-scenes.ts';
import type { LifeCatalog } from './types.ts';

/** 最初の試作の人生カタログ。恋愛の場面は区切り3で足す。 */
export const lifeCatalog: LifeCatalog = {
  families,
  goals,
  scenes: [...familyScenes, ...ownScenes, ...memoryScenes],
};
