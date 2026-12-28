import type { AxisMark } from '../life-review/axes.ts';
import type { Milestone } from '../shared/types.ts';
import type { Place } from './script.ts';

export const SKILLS = [
  'study',
  'body',
  'expression',
  'social',
  'craft',
] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Readonly<Record<Skill, number>>;

export const LIFE_PILLARS = [
  'work',
  'money',
  'love',
  'siblings',
  'freeTime',
] as const;
export type LifePillar = (typeof LIFE_PILLARS)[number];
export type LifePillars = Readonly<Record<LifePillar, number>>;
export type PillarChanges = Readonly<Partial<Record<LifePillar, number>>>;

export type LifeLength = 'short' | 'normal' | 'long';

/** 選んだ後に起きること。 */
export interface Aftermath {
  readonly tone: 'good' | 'soso' | 'bad';
  readonly text: string;
  readonly pillars: PillarChanges;
  /** きょうだいに助けを頼めるほど困ったとき、その内容と、苦しくなった柱。 */
  readonly trouble?: { readonly text: string; readonly pillar: LifePillar };
}

/** 選んで進む道。家の力を使えなかったときの別の道も、同じ形で表す。 */
export interface Path {
  readonly label: string;
  /** 選ぶ前に見せる、起きそうなこと。数字は書かない。 */
  readonly hints: readonly string[];
  readonly grows: readonly Skill[];
  readonly helpfulSkill?: Skill;
  readonly memory?: string;
  readonly aftermaths: readonly Aftermath[];
}

export interface Choice extends Path {
  readonly id: string;
  readonly requires?: { readonly skill: Skill; readonly level: number };
  /** 家の力を望む選択。使えなかったときに進む、別の道を必ず持つ。 */
  readonly claim?: { readonly otherwise: Path };
  /** 家の力を、きょうだいのために使わない選択。 */
  readonly yields?: true;
}

export interface Scene {
  readonly id: string;
  readonly milestone: Milestone;
  readonly title: string;
  readonly text: string;
  /** 全員に同時に届く、家族の場面。 */
  readonly family?: true;
  /** この思い出を持つ人にだけ届く。 */
  readonly followsMemory?: string;
  readonly choices: readonly Choice[];
}

export interface Family {
  readonly id: string;
  readonly name: string;
  readonly introduction: string;
  readonly startingSkills: Partial<Skills>;
  /** 節目ごとに増える家の力。何人分かで表す。 */
  readonly support: Readonly<Partial<Record<Milestone, number>>>;
}

export interface LifeGoal {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly pillar: LifePillar;
  readonly pillarLevel: Readonly<Record<LifeLength, number>>;
  readonly skill: Skill;
  readonly skillLevel: Readonly<Record<LifeLength, number>>;
}

/** 恋の相手。 */
export interface Character {
  readonly id: string;
  readonly name: string;
  /** この得意が育っていると、出会いやすい。 */
  readonly skill: Skill;
  /** 大事にしているもの。仲を深めるまで見えない。 */
  readonly value: AxisMark;
  readonly place: Place;
  readonly meet: string;
  readonly deepen: string;
  readonly yes: string;
  readonly no: string;
  readonly marry: string;
}

export interface LifeCatalog {
  readonly families: readonly Family[];
  readonly goals: readonly LifeGoal[];
  readonly scenes: readonly Scene[];
  readonly characters: readonly Character[];
}
