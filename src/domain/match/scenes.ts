import type {
  Aftermath,
  Choice,
  LifeCatalog,
  Path,
  Scene,
} from '../life-catalog/types.ts';
import type { Milestone, Random } from '../shared/types.ts';
import { weightOf } from './effort.ts';
import {
  type LifeRecord,
  type MatchState,
  RuleViolation,
  type Sibling,
} from './match-state.ts';

export const pick = <T>(items: readonly T[], random: Random): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError('選ぶ候補がありません');
  return item;
};

export const findScene = (catalog: LifeCatalog, id: string): Scene => {
  const scene = catalog.scenes.find((candidate) => candidate.id === id);
  if (!scene) throw new RuleViolation(`場面がありません: ${id}`);
  return scene;
};

export const findChoice = (scene: Scene, id: string): Choice => {
  const choice = scene.choices.find((candidate) => candidate.id === id);
  if (!choice) throw new RuleViolation(`選択肢がありません: ${id}`);
  return choice;
};

/** 得意も家の力も足りていて、今選べるか。 */
export const isAvailable = (
  choice: Choice,
  sibling: Sibling,
  support: number,
): boolean =>
  (!choice.requires ||
    sibling.skills[choice.requires.skill] >= choice.requires.level) &&
  (!choice.claim || support > 0);

/** 大人として数え始める年齢（仮）。仕様004。 */
export const ADULT = 22;

/** 大人になってから、続きへ行った思い出。 */
const returnedMemories = (
  catalog: LifeCatalog,
  { id }: Sibling,
  records: readonly LifeRecord[],
): string[] =>
  records.flatMap((record) =>
    record.type === 'chose' &&
    record.sibling === id &&
    record.milestone >= ADULT
      ? (findScene(catalog, record.sceneId).followsMemory ?? [])
      : [],
  );

export const hasReturned = (
  ...args: Parameters<typeof returnedMemories>
): boolean => returnedMemories(...args).length > 0;

/**
 * 大人になってから、まだ続きが届いていない思い出。1つの思い出が、大人に何度も返らないようにする。
 * 子どものうちに届いた続きは数えない。
 */
export const waitingMemories = (
  catalog: LifeCatalog,
  sibling: Sibling,
  records: readonly LifeRecord[],
): string[] => {
  const returned = returnedMemories(catalog, sibling, records);
  return sibling.memories.filter((memory) => !returned.includes(memory));
};

type PickScene = (scenes: readonly Scene[]) => Scene;

/** 直前の対戦で見ていない場面から先に選ぶ。 */
export const pickUnseen =
  (seen: readonly string[], random: Random): PickScene =>
  (scenes) => {
    const unseen = scenes.filter(({ id }) => !seen.includes(id));
    return pick(unseen.length > 0 ? unseen : scenes, random);
  };

/** 節目ごとに、家族の出来事が起きる回数（仮）。仕様032。 */
const FAMILY_TIMES = { short: 1, normal: 1, long: 2 } as const;

/** 次に起きる家族の出来事。前の場面に続くものがあれば、それを先に選ぶ。もう起きなければnull。 */
export function nextFamilyScene(
  catalog: LifeCatalog,
  milestone: Milestone,
  {
    dealtScenes: dealt,
    seenBefore,
    lifeLength,
  }: Pick<MatchState, 'dealtScenes' | 'seenBefore' | 'lifeLength'>,
  random: Random,
): Scene | null {
  const all = catalog.scenes.filter(
    (scene) => scene.family && scene.milestone === milestone,
  );
  const fresh = all.filter(({ id }) => !dealt.includes(id));
  if (all.length - fresh.length >= FAMILY_TIMES[lifeLength]) return null;
  const sequels = fresh.filter(
    ({ followsScene }) => followsScene && dealt.includes(followsScene),
  );
  const first = fresh.filter(
    ({ followsScene, spare }) => !followsScene && !spare,
  );
  const spare = fresh.filter(({ followsScene }) => !followsScene);
  const candidates = [sequels, first, spare].find(({ length }) => length > 0);
  return candidates ? pickUnseen(seenBefore, random)(candidates) : null;
}

/** よい結果の起きやすさは、役立つ得意が1段階育つごとに増える。 */
export function pickAftermath(
  path: Path,
  sibling: Sibling,
  random: Random,
): Aftermath {
  const skill = path.helpfulSkill ? sibling.skills[path.helpfulSkill] : 0;
  const weights = path.aftermaths.map((each) => weightOf(each, skill));
  let rest = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  const aftermath = path.aftermaths[index];
  if (!aftermath) throw new RangeError('その後の候補がありません');
  return aftermath;
}
