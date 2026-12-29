import type { LifeCatalog, Scene } from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import type { MatchState, Sibling } from './match-state.ts';
import { findScene, pickUnseen, waitingMemories } from './scenes.ts';

/** 地図に出す行き先。仕様028。 */
export interface Spot {
  readonly sceneId: string;
  /** 前の選択の続きがある。 */
  readonly follows: boolean;
  /** 先に来ていて、行けば会える人。 */
  readonly meets: readonly SiblingId[];
}

/** 選べる出来事が、なるべくこの数より少なくならないようにする（仮）。 */
const ENOUGH = 4;

/** 場所が決まっていない場面は、1つの場面を1つの場所とみなす。 */
const placeOf = ({ id, place }: Scene): string => place ?? id;

/** 1人の番で、行ける場所と、そこで起きる出来事を決める。 */
export function spotsFor(
  catalog: LifeCatalog,
  milestone: Milestone,
  {
    dealtScenes,
    seenBefore,
    records,
    upcoming,
    visited,
  }: Pick<
    MatchState,
    'dealtScenes' | 'seenBefore' | 'records' | 'upcoming' | 'visited'
  >,
  sibling: Sibling,
  random: Random,
): Spot[] {
  const memories = waitingMemories(catalog, sibling, records);
  const open = catalog.scenes.filter(
    (scene) =>
      scene.milestone === milestone &&
      !scene.family &&
      !dealtScenes.includes(scene.id),
  );
  const plain = open.filter(({ followsMemory }) => !followsMemory);
  const follows = open.filter(
    ({ followsMemory }) => followsMemory && memories.includes(followsMemory),
  );
  // だれの続きでもない出来事が残り少なければ、続きのない人に残す。
  const isScarce = plain.length <= upcoming.length && follows.length > 0;
  const mine = isScarce ? follows : [...follows, ...plain];
  const pickScene = pickUnseen(seenBefore, random);
  /** 場所ごとに1つずつ選ぶ。続きがあれば、続きを先にする。 */
  const pickEach = (scenes: readonly Scene[]): Scene[] =>
    [...new Set(scenes.map(placeOf))].map((place) => {
      const here = scenes.filter((scene) => placeOf(scene) === place);
      // 古い思い出から先に返す。後からできた思い出が、幼いころの続きを追い越さない。
      const oldest = memories.find((memory) =>
        here.some(({ followsMemory }) => followsMemory === memory),
      );
      return pickScene(
        here.filter(({ followsMemory }) => followsMemory === oldest),
      );
    });
  const first = pickEach(mine);
  // 場所が少ないときは、同じ場所の別の出来事も見せる。
  const second = pickEach(mine.filter((scene) => !first.includes(scene)));
  const more = second.slice(0, Math.max(0, ENOUGH - first.length));
  return [...first, ...more].map((scene) => ({
    sceneId: scene.id,
    follows: follows.includes(scene),
    meets: visited.flatMap((visit) =>
      placeOf(findScene(catalog, visit.sceneId)) === placeOf(scene)
        ? [visit.sibling]
        : [],
    ),
  }));
}
