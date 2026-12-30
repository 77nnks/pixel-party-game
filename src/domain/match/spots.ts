import type { LifeCatalog, Scene, SquareKind } from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import { HOME, entranceOf, placeOfSquare } from './board.ts';
import { destinationOf } from './life-path.ts';
import type { MatchState, Sibling } from './match-state.ts';
import {
  ADULT,
  hasReturned,
  nextFamilyScene,
  pickUnseen,
  waitingMemories,
} from './scenes.ts';

/** 1人の番で、そのマスに止まると起きること。仕様028、032。 */
export interface Spot {
  readonly square: number;
  readonly kind: SquareKind;
  /** 出来事と家族のマスだけにある。 */
  readonly sceneId?: string;
  /** 前の選択の続き。通るときにも止まれる。 */
  readonly follows: boolean;
  /** 今このマスにいる、きょうだい。 */
  readonly meets: readonly SiblingId[];
  /** 目が足りなくても止まれる。大人になって初めて行く、いちばん古い思い出の続き。 */
  readonly calls?: boolean;
  /** 進路の目的地。通るときにも止まれて、試練だけが起きる。仕様035。 */
  readonly goal?: true;
}

/** 番の人が進む前に、全部のマスで起きることを決める。だれにでも見せてよい種類も返す。 */
export function spotsFor(
  catalog: LifeCatalog,
  milestone: Milestone,
  state: Pick<
    MatchState,
    'dealtScenes' | 'seenBefore' | 'records' | 'lifeLength' | 'squares'
  > & { readonly siblings: readonly Pick<Sibling, 'id'>[] },
  sibling: Sibling,
  random: Random,
): { readonly spots: Spot[]; readonly kinds: SquareKind[] } {
  const { records, dealtScenes, seenBefore } = state;
  const memories = waitingMemories(catalog, sibling, records);
  const open = catalog.scenes.filter(
    (scene) =>
      scene.milestone === milestone &&
      !scene.family &&
      !dealtScenes.includes(scene.id),
  );
  const pickScene = pickUnseen(seenBefore, random);
  const layout = catalog.town.squares;
  const scenes = new Map<number, Scene>();
  const put = (scene: Scene, squares: readonly number[]) => {
    const square = squares.find((each) => !scenes.has(each));
    if (square !== undefined) scenes.set(square, scene);
  };
  const goal = sibling.path
    ? entranceOf(destinationOf(sibling.path, catalog))
    : null;
  const all = [...layout.keys()].filter((square) => square !== goal);
  const events = all.filter((square) => layout[square] === 'event');

  // 古い思い出から先に返す。同じ場所に続きが重なれば、出来事のほかのマスも使う。
  for (const memory of memories) {
    const sequels = open.filter(
      ({ followsMemory }) => followsMemory === memory,
    );
    if (sequels.length === 0) continue;
    const scene = pickScene(sequels);
    put(
      scene,
      scene.place
        ? [
            ...events,
            ...all.filter((square) => layout[square] !== 'family'),
          ].filter((square) => placeOfSquare(square) === scene.place)
        : events,
    );
  }
  const follows = new Set(scenes.keys());
  const plain = open.filter(({ followsMemory }) => !followsMemory);
  for (const square of events) {
    if (scenes.has(square)) continue;
    const left = plain.filter((scene) => ![...scenes.values()].includes(scene));
    const here = left.filter(({ place }) => place === placeOfSquare(square));
    const candidates =
      here.length > 0 ? here : left.filter(({ place }) => !place);
    if (candidates.length > 0) scenes.set(square, pickScene(candidates));
  }

  const family = nextFamilyScene(catalog, milestone, state, random);
  const kinds = layout.map((kind, square): SquareKind => {
    const isOpen =
      kind === 'family'
        ? family !== null && square !== goal
        : kind !== 'event' || scenes.has(square);
    return isOpen
      ? kind
      : (catalog.town.instead[placeOfSquare(square)] ?? 'happening');
  });
  const called =
    milestone >= ADULT && !hasReturned(catalog, sibling, records)
      ? [...follows][0]
      : undefined;
  const spots = kinds.map((kind, square): Spot => {
    const scene = scenes.get(square) ?? (kind === 'family' ? family : null);
    return {
      square,
      kind: follows.has(square) ? 'event' : kind,
      ...(scene && { sceneId: scene.id }),
      follows: follows.has(square),
      ...(square === called && { calls: true }),
      ...(square === goal && { goal: true as const }),
      meets: state.siblings.flatMap(({ id }) =>
        id !== sibling.id && (state.squares?.[id] ?? HOME) === square
          ? [id]
          : [],
      ),
    };
  });
  return { spots, kinds };
}
