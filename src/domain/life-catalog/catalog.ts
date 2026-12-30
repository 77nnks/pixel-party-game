import { characters } from './characters.ts';
import { episodes } from './episodes/index.ts';
import { families } from './families.ts';
import { happenings } from './happenings.ts';
import { goals } from './goals.ts';
import { familyScenes } from './scenes/family-scenes.ts';
import { memoryScenes } from './scenes/memory-scenes.ts';
import { ownScenes } from './scenes/own-scenes.ts';
import { scripts } from './scripts.ts';
import type { LifeCatalog, Scene } from './types.ts';
import { upheavals } from './upheavals.ts';

const scenes: readonly Scene[] = [
  ...familyScenes,
  ...ownScenes,
  ...memoryScenes,
  ...episodes.map(({ scene }) => scene),
];

/** 最初の試作の人生カタログ。 */
export const lifeCatalog: LifeCatalog = {
  families,
  goals,
  scenes: scenes.map((scene) => {
    const place = scripts[scene.id]?.place;
    return place ? { ...scene, place } : scene;
  }),
  characters,
  happenings,
  town: {
    squares: [
      ...(['event', 'family', 'item', 'event'] as const),
      ...(['study', 'event', 'event', 'item'] as const),
      ...(['event', 'pay', 'item', 'happening'] as const),
      ...(['event', 'pay', 'study', 'item'] as const),
      ...(['event', 'happening', 'study', 'rest'] as const),
      ...(['event', 'item', 'rest', 'happening'] as const),
    ],
    instead: {
      'living-room': 'rest',
      classroom: 'study',
      office: 'pay',
      'one-room': 'rest',
    },
    turns: { short: 2, normal: 3, long: 5 },
  },
  upheavals,
};
