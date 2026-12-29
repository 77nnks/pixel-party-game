import type {
  Aftermath,
  Choice,
  LifeCatalog,
  Path,
  Scene,
} from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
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

type Dealt = Record<SiblingId, string>;

type PickScene = (scenes: readonly Scene[]) => Scene;

/** 直前の対戦で見ていない場面から先に選ぶ。 */
export const pickUnseen =
  (seen: readonly string[], random: Random): PickScene =>
  (scenes) => {
    const unseen = scenes.filter(({ id }) => !seen.includes(id));
    return pick(unseen.length > 0 ? unseen : scenes, random);
  };

/** 前の場面に続く家族の場面があれば、それを先に選ぶ。 */
function pickFamilyScene(
  fresh: readonly Scene[],
  dealt: readonly string[],
  pickScene: PickScene,
): Scene | null {
  const family = fresh.filter((scene) => scene.family);
  const sequels = family.filter(
    ({ followsScene }) => followsScene && dealt.includes(followsScene),
  );
  const candidates =
    sequels.length > 0
      ? sequels
      : family.filter(({ followsScene }) => !followsScene);
  return candidates.length > 0 ? pickScene(candidates) : null;
}

/** 前の選択に続くもの、家族の場面、まだ届いていないものの順に届ける。足りなければnull。 */
function dealTo(
  siblings: readonly Sibling[],
  own: readonly Scene[],
  family: Scene | null,
  memoriesOf: (sibling: Sibling) => readonly string[],
  pickScene: PickScene,
): Dealt | null {
  const scenes: Dealt = {};
  for (const sibling of siblings) {
    const taken = Object.values(scenes);
    const open = own.filter(({ id }) => !taken.includes(id));
    // 古い思い出から先に返す。後からできた思い出が、幼いころの続きを追い越さない。
    const oldest = memoriesOf(sibling).find((memory) =>
      open.some(({ followsMemory }) => followsMemory === memory),
    );
    const candidates = open.filter(
      ({ followsMemory }) => followsMemory === oldest,
    );
    if (oldest === undefined && family) {
      scenes[sibling.id] = family.id;
      continue;
    }
    if (candidates.length === 0) return null;
    scenes[sibling.id] = pickScene(candidates).id;
  }
  return scenes;
}

/**
 * その回の場面を届ける。同じ場面は、1回の対戦で2人に届けない。
 * まだ見ていない場面が足りなければnull。
 */
export function dealScenes(
  catalog: LifeCatalog,
  milestone: Milestone,
  {
    siblings,
    round,
    dealtScenes: dealt,
    seenBefore,
    records,
  }: Pick<
    MatchState,
    'siblings' | 'round' | 'dealtScenes' | 'seenBefore' | 'records'
  >,
  random: Random,
): Dealt | null {
  const pickScene = pickUnseen(seenBefore, random);
  const fresh = catalog.scenes.filter(
    (scene) => scene.milestone === milestone && !dealt.includes(scene.id),
  );
  const own = fresh.filter((scene) => !scene.family);
  const deal = (family: Scene | null) =>
    dealTo(
      siblings,
      own,
      family,
      (sibling) => waitingMemories(catalog, sibling, records),
      pickScene,
    );
  const family = pickFamilyScene(fresh, dealt, pickScene);
  const isFamilyFirst = round === 0 && family !== null && !family.spare;
  return (isFamilyFirst ? null : deal(null)) ?? deal(family);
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
