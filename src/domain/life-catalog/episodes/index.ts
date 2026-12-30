import type { Marks } from '../choice-marks.ts';
import type { Script } from '../script.ts';
import { at5 } from './at-5.ts';
import { at10 } from './at-10.ts';
import { at15 } from './at-15.ts';
import { at18 } from './at-18.ts';
import { at22 } from './at-22.ts';
import { at30 } from './at-30.ts';
import { at45 } from './at-45.ts';
import { at65 } from './at-65.ts';
import { aroundTown } from './around-town.ts';
import type { Episode } from './episode.ts';

/** 1つの節目につき、1つのファイルに書く。新しい場所の出来事だけは、まとめて書く。 */
export const episodes: readonly Episode[] = [
  at5,
  at10,
  at15,
  at18,
  at22,
  at30,
  at45,
  at65,
  aroundTown,
].flat();

export const episodeScripts: Readonly<Record<string, Script>> =
  Object.fromEntries(episodes.map(({ scene, script }) => [scene.id, script]));

export const episodeAxes: Readonly<
  Record<string, Readonly<Record<string, Marks>>>
> = Object.fromEntries(episodes.map(({ scene, axes }) => [scene.id, axes]));
