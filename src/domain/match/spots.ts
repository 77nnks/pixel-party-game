import type { LifeCatalog, Scene } from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import { RING, SQUARES } from './board.ts';
import type { MatchState, Sibling } from './match-state.ts';
import {
  ADULT,
  findScene,
  hasReturned,
  pickUnseen,
  waitingMemories,
} from './scenes.ts';

/** 地図に出す行き先。仕様028。 */
export interface Spot {
  readonly sceneId: string;
  /** 前の選択の続きがある。 */
  readonly follows: boolean;
  /** 先に来ていて、行けば会える人。 */
  readonly meets: readonly SiblingId[];
  /** 出来事のあるマス。前の版で始めた番には、ない。仕様031。 */
  readonly square?: number;
  /** 目が足りなくても止まれる。大人になって初めて行く、いちばん古い思い出の続き。 */
  readonly calls?: boolean;
}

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
  // マスは、場所ごとに2つある。
  const second = pickEach(mine.filter((scene) => !first.includes(scene)));
  const spots = placeOnBoard([...first, ...second]);
  const called =
    milestone >= ADULT && !hasReturned(catalog, sibling, records)
      ? memories.find((memory) =>
          spots.some(({ scene }) => scene.followsMemory === memory),
        )
      : undefined;
  return spots.map(({ scene, square }) => ({
    sceneId: scene.id,
    square,
    follows: follows.includes(scene),
    ...(called !== undefined &&
      scene.followsMemory === called && { calls: true }),
    meets: visited.flatMap((visit) =>
      placeOf(findScene(catalog, visit.sceneId)) === placeOf(scene)
        ? [visit.sibling]
        : [],
    ),
  }));
}

/** 出来事を、その場所のマスに置く。場所が決まっていなければ、空いたマスに置く。 */
const placeOnBoard = (scenes: readonly Scene[]) => {
  const taken = new Set<number>();
  const take = (squares: readonly number[], scene: Scene) => {
    const square = squares.find((each) => !taken.has(each));
    if (square === undefined) return [];
    taken.add(square);
    return [{ scene, square }];
  };
  const homeOf = ({ place }: Scene) =>
    RING.findIndex((each) => each === place) * 2;
  const placed = scenes.filter(({ place }) => place);
  const loose = scenes.filter(({ place }) => !place);
  const all = Array.from({ length: SQUARES }, (_, i) => i);
  return [
    ...placed.flatMap((scene) =>
      take([homeOf(scene), homeOf(scene) + 1], scene),
    ),
    ...loose.flatMap((scene) => take(all, scene)),
  ];
};
