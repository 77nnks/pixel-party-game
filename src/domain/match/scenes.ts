import type {
  Aftermath,
  Choice,
  LifeCatalog,
  Path,
  Scene,
} from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import { type LifeRecord, RuleViolation, type Sibling } from './match-state.ts';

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
const ADULT = 22;

/**
 * 大人になってから、まだ続きが届いていない思い出。1つの思い出が、大人に何度も返らないようにする。
 * 子どものうちに届いた続きは数えない。
 */
const waitingMemories = (
  catalog: LifeCatalog,
  sibling: Sibling,
  records: readonly LifeRecord[],
): string[] => {
  const returned = records.flatMap((record) =>
    record.type === 'chose' &&
    record.sibling === sibling.id &&
    record.milestone >= ADULT
      ? [findScene(catalog, record.sceneId).followsMemory]
      : [],
  );
  return sibling.memories.filter((memory) => !returned.includes(memory));
};

/**
 * 1人ずつに場面を届ける。前の選択に続くもの、家族の場面、まだ届いていないものの順に選ぶ。
 * 家族の場面のほかは、同じ場面を2人に届けない。
 */
export function dealScenes(
  catalog: LifeCatalog,
  milestone: Milestone,
  siblings: readonly Sibling[],
  dealt: readonly string[],
  records: readonly LifeRecord[],
  random: Random,
): Record<SiblingId, string> {
  const used = new Set(dealt);
  const fresh = catalog.scenes.filter(
    (scene) => scene.milestone === milestone && !used.has(scene.id),
  );
  const family = fresh.find((scene) => scene.family);
  const scenes: Record<SiblingId, string> = {};

  for (const sibling of siblings) {
    const open = fresh.filter((scene) => !used.has(scene.id) && !scene.family);
    const memories = waitingMemories(catalog, sibling, records);
    // 古い思い出から先に返す。後からできた思い出が、幼いころの続きを追い越さない。
    const oldest = memories.find((memory) =>
      open.some(({ followsMemory }) => followsMemory === memory),
    );
    const sequels = open.filter(
      ({ followsMemory }) =>
        followsMemory !== undefined && followsMemory === oldest,
    );
    const others = open.filter((scene) => scene.followsMemory === undefined);
    const scene =
      sequels.length > 0
        ? pick(sequels, random)
        : (family ?? pick(others, random));
    scenes[sibling.id] = scene.id;
    if (!scene.family) used.add(scene.id);
  }
  return scenes;
}

/** よい結果の起きやすさは、役立つ得意が1段階育つごとに増える。 */
export function pickAftermath(
  path: Path,
  sibling: Sibling,
  random: Random,
): Aftermath {
  const skill = path.helpfulSkill ? sibling.skills[path.helpfulSkill] : 0;
  const weights = path.aftermaths.map(({ tone }) =>
    tone === 'good' ? 1 + skill : 1,
  );
  let rest = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  const aftermath = path.aftermaths[index];
  if (!aftermath) throw new RangeError('その後の候補がありません');
  return aftermath;
}
