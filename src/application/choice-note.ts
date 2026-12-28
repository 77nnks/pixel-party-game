import type { Choice, Scene, Skill } from '../domain/life-catalog/types.ts';
import type { Sibling } from '../domain/match/match-state.ts';

export const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  study: '学び',
  body: '体',
  expression: '表現',
  social: '人づきあい',
  craft: 'ものづくり',
};

/** 家の力を使う道があるか。あるときだけ、残りを見せる。 */
export const usesSupport = (scene: Scene): boolean =>
  scene.choices.some(({ claim }) => claim);

/** 選択肢に添える言葉。起きそうなことか、選ぶのに足りないもの。数字は書かない。 */
export function choiceNote(
  { requires, helpfulSkill, hints, claim }: Choice,
  { skills }: Pick<Sibling, 'skills'>,
  support: number,
): string {
  if (requires && skills[requires.skill] < requires.level) {
    return `${SKILL_NAMES[requires.skill]}が足りない`;
  }
  if (claim && support < 1) return '家の力が残っていない';
  const helps =
    helpfulSkill && skills[helpfulSkill] > 0
      ? `${SKILL_NAMES[helpfulSkill]}が得意なので、うまくいきやすい`
      : null;
  return [...hints, helps].filter(Boolean).join('・');
}
