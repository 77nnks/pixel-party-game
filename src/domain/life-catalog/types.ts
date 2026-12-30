import type { AxisMark } from './choice-marks.ts';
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

export const KEEPSAKE_PICTURES = [
  'drawing',
  'box',
  'book',
  'trophy',
  'guitar',
  'telescope',
  'plant',
  'dog',
  'photo',
  'mug',
  'tool',
  'ball',
  'shell',
  'letter',
  'cake',
  'radio',
  'hat',
  'bag',
] as const;

/** 思い出の品。絵は、題材の近いものを使い回す。 */
export interface Keepsake {
  readonly name: string;
  readonly picture: (typeof KEEPSAKE_PICTURES)[number];
}

/** 選んで進む道。家の力を使えなかったときの別の道も、同じ形で表す。 */
export interface Path {
  readonly label: string;
  /** 選ぶ前に見せる、起きそうなこと。数字は書かない。 */
  readonly hints: readonly string[];
  readonly grows: readonly Skill[];
  readonly helpfulSkill?: Skill;
  readonly memory?: string;
  /** 実家の居間に残る品。 */
  readonly keepsake?: Keepsake;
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
  /** 出来事が起きる場所。地図の行き先になる。 */
  readonly place?: Place;
  readonly title: string;
  /** 台本の前に書いた、場面のあらまし。 */
  readonly text?: string;
  /** 全員に同時に届く、家族の場面。 */
  readonly family?: true;
  /** 1人ずつの場面が足りないときだけ届く、家族の場面。 */
  readonly spare?: true;
  /** この思い出を持つ人にだけ届く。 */
  readonly followsMemory?: string;
  /** この場面が前に届いた対戦だけで届く、家族の場面。 */
  readonly followsScene?: string;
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

/** 子どもの進路の方向。得意と1つずつ対になる。仕様035。 */
export interface Direction {
  readonly skill: Skill;
  readonly name: string;
  readonly description: string;
  /** 1段階と2段階の、目的地と試練の名前。 */
  readonly places: readonly [Place, Place];
  readonly trials: readonly [string, string];
}

/** 給料の出方。 */
export interface Pay {
  /** 夢の段階（0〜4）ごとの、お金の動き。並んだ中のどれかが、同じ割合で出る。 */
  readonly amounts: readonly (readonly number[])[];
  /** 給料と一緒に動く柱と、その割合。 */
  readonly aside?: {
    readonly pillar: LifePillar;
    readonly change: number;
    readonly chance: number;
  };
  /** この年齢からは、給料が下がる。 */
  readonly fadesFrom?: Milestone;
}

/** 18歳から目指す夢。職業でもある。仕様035。 */
export interface Dream {
  readonly id: string;
  readonly name: string;
  /** 働く人としての呼び名。給料のときに使う。 */
  readonly job: string;
  readonly skill: Skill;
  readonly description: string;
  /** 給料の特徴。数は書かない。 */
  readonly payNote: string;
  /** 3段階と4段階の、目的地と試練の名前。 */
  readonly places: readonly [Place, Place];
  readonly trials: readonly [string, string];
  readonly pay: Pay;
  /** きょうだいが自分の店に止まると、お金が増える。 */
  readonly keepsShop?: true;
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

/** 全員を巻き込む、予想外の出来事。仕様030。 */
export interface Upheaval {
  readonly id: string;
  /** 起きることがある節目。 */
  readonly ages: readonly Milestone[];
  readonly place: Place;
  /** 大きく動く柱。きょうだい仲は、いつも別に動く。 */
  readonly pillar: Exclude<LifePillar, 'siblings'>;
  readonly title: string;
  readonly story: string;
  /** 力を合わせるときと、抜け駆けするときに、すること。 */
  readonly join: string;
  readonly slip: string;
  readonly success: string;
  readonly failure: string;
}

/** ハプニングマスで起きること。仕様032。 */
export interface Happening {
  /** 起きることがある年齢。 */
  readonly from: number;
  readonly to: number;
  readonly text: string;
  readonly pillar: LifePillar;
  readonly lucky: boolean;
}

/** すごろくのマスの種類。仕様032。 */
export type SquareKind =
  'event' | 'family' | 'item' | 'pay' | 'study' | 'rest' | 'happening';

/** 町のマスの種類と、節目ごとに番が来る回数。 */
export interface Town {
  readonly squares: readonly SquareKind[];
  /** その場所の出来事が残っていない出来事マスの、代わり。仕様033。 */
  readonly instead: Readonly<Partial<Record<Place, SquareKind>>>;
  readonly turns: Readonly<Record<LifeLength, number>>;
}

export interface LifeCatalog {
  readonly town: Town;
  readonly happenings: readonly Happening[];
  readonly families: readonly Family[];
  readonly directions: readonly Direction[];
  readonly dreams: readonly Dream[];
  readonly scenes: readonly Scene[];
  readonly characters: readonly Character[];
  readonly upheavals: readonly Upheaval[];
}
