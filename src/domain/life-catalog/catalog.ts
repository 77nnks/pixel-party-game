import { characters } from './characters.ts';
import { episodes } from './episodes/index.ts';
import { families } from './families.ts';
import { happenings } from './happenings.ts';
import { directions, dreams } from './paths.ts';
import { familyScenes } from './scenes/family-scenes.ts';
import { memoryScenes } from './scenes/memory-scenes.ts';
import { ownScenes } from './scenes/own-scenes.ts';
import { scripts } from './scripts.ts';
import type { LifeCatalog, Scene, SquareKind } from './types.ts';
import { upheavals } from './upheavals.ts';

const scenes: readonly Scene[] = [
  ...familyScenes,
  ...ownScenes,
  ...memoryScenes,
  ...episodes.map(({ scene }) => scene),
];

const KINDS: Readonly<Record<string, SquareKind>> = {
  E: 'event',
  F: 'family',
  I: 'item',
  P: 'pay',
  S: 'study',
  R: 'rest',
  H: 'happening',
};
/** 町のマスの種類（仮）。地図と同じ並び。場所の入り口は、わが家のほかは出来事。
 * 家族のマスは、だれの近くにもあるように、町に散らす。仕様035。 */
const layout = [
  'EPIESHEIFEHIE',
  'H  E  F  E  P',
  'EIHESFEIEEPEE',
  'I  E  F  S  E',
  'EPFREIEPFEIPE',
].flatMap((row) => [...row].flatMap((mark) => KINDS[mark] ?? []));

/** 最初の試作の人生カタログ。 */
export const lifeCatalog: LifeCatalog = {
  families,
  directions,
  dreams,
  scenes: scenes.map((scene) => {
    const place = scripts[scene.id]?.place;
    return place ? { ...scene, place } : scene;
  }),
  characters,
  happenings,
  town: {
    squares: layout,
    // 新しい場所は、その場所らしいマスになる。出来事が増えたら、出来事が先に起きる。
    instead: {
      'living-room': 'rest',
      classroom: 'study',
      office: 'pay',
      'one-room': 'rest',
      mountain: 'rest',
      university: 'study',
      library: 'study',
      hospital: 'happening',
      station: 'happening',
      stadium: 'happening',
      park: 'rest',
      workshop: 'study',
      hall: 'happening',
    },
    turns: { short: 2, normal: 3, long: 5 },
  },
  upheavals,
};
