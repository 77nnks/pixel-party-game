import type {
  Character,
  LifeCatalog,
  LifePillars,
  Skills,
} from '../life-catalog/types.ts';
import { choiceAxes } from '../life-catalog/choice-axes.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';

/** 恋の場面が届く節目。どの人にも同じ回数だけ届く。仕様006。 */
export const ROMANCE: readonly Milestone[] = [15, 22, 30, 45];
const MARRIAGE = 22;

/** 恋の相手との関係。 */
export interface Bond {
  readonly character: string;
  readonly closeness: number;
  readonly stage: 'met' | 'lover' | 'married';
}

export const LOVE_CHOICES = [
  'deepen',
  'confess',
  'friends',
  'marry',
  'together',
  'gather',
  'own',
] as const;
export type LoveChoice = (typeof LOVE_CHOICES)[number];

export const loveOptions = (
  { stage }: Bond,
  age: Milestone,
): readonly LoveChoice[] => {
  switch (stage) {
    case 'met':
      return ['deepen', 'confess', 'friends'];
    case 'lover':
      return age >= MARRIAGE
        ? ['marry', 'together', 'own']
        : ['together', 'own'];
    case 'married':
      return ['together', 'gather', 'own'];
  }
};

/** 選んだときに動く柱（仮）。告白は、うまくいったときだけ動く。 */
export const LOVE_REWARDS: Readonly<Record<LoveChoice, Partial<LifePillars>>> =
  {
    deepen: {},
    confess: { love: 1, freeTime: 1 },
    friends: { freeTime: 1 },
    marry: { love: 1, money: 1 },
    together: { love: 1 },
    gather: { siblings: 1 },
    own: { freeTime: 1 },
  };

interface Chosen {
  readonly sceneId: string;
  readonly choiceId: string;
}

/** これまでの選択が、相手の大事にしているものと合う度合い。0から2。得意は見ない。 */
export function compatibility(
  { value }: Character,
  choices: readonly Chosen[],
): 0 | 1 | 2 {
  const marks = choices.flatMap(({ sceneId, choiceId }) => {
    const mark = choiceAxes[sceneId]?.[choiceId]?.[AXIS_OF[value]];
    return mark ? [mark] : [];
  });
  if (marks.length === 0) return 0;
  const share = marks.filter((mark) => mark === value).length / marks.length;
  return share >= 0.6 ? 2 : share >= 0.35 ? 1 : 0;
}

const AXIS_OF = {
  飛び込む: 0,
  見きわめる: 0,
  自分の夢: 1,
  まわりの人: 1,
  気持ち: 2,
  理屈: 2,
} as const;

/** 相手が大事にしているもの。仲を深めるか、恋人になるまで見えない。 */
export const knownValue = (
  bond: Bond | null,
  { characters }: Pick<LifeCatalog, 'characters'>,
): Character['value'] | null =>
  bond && (bond.closeness > 0 || bond.stage !== 'met')
    ? (characters.find(({ id }) => id === bond.character)?.value ?? null)
    : null;

/** 告白がうまくいく割合を、10回のうち何回かで表す（仮）。 */
const PROSPECT = { base: 2, perMatch: 2, perCloseness: 1, deep: 2, max: 9 };

export const prospectOf = (
  match: number,
  closeness: number,
  cheers = 0,
): number =>
  Math.min(
    PROSPECT.max,
    PROSPECT.base +
      PROSPECT.perMatch * match +
      PROSPECT.perCloseness * Math.min(PROSPECT.deep, closeness) +
      cheers,
  );

export type LoveOutlook = 'faint' | 'fair' | 'bright';
export const loveOutlookOf = (prospect: number): LoveOutlook =>
  prospect <= 3 ? 'faint' : prospect <= 5 ? 'fair' : 'bright';

export interface Confession {
  readonly sibling: SiblingId;
  readonly prospect: number;
}

/**
 * 同じ相手への告白から、恋人になる人を決める。まず1人ずつうまくいくかを決め、
 * 2人以上なら見込みの高い人、それも同じなら偶然で決まる。
 */
export function answerConfessions(
  confessions: readonly Confession[],
  random: Random,
): SiblingId | null {
  const accepted = confessions.filter(
    ({ prospect }) => random() * 10 < prospect,
  );
  const best = Math.max(...accepted.map(({ prospect }) => prospect));
  const top = accepted.filter(({ prospect }) => prospect === best);
  return top[Math.floor(random() * top.length)]?.sibling ?? null;
}

interface Seeker {
  readonly skills: Skills;
  readonly pastLoves: readonly string[];
}

/** 育った得意と、最後に選んだ道に近い所にいる人と出会う。 */
export function encounter(
  { characters }: LifeCatalog,
  { skills, pastLoves }: Seeker,
  latest: readonly string[],
  taken: readonly string[],
  random: Random,
): Bond | null {
  const free = characters.filter(
    ({ id }) => !pastLoves.includes(id) && !taken.includes(id),
  );
  const nearness = ({ skill }: Character) =>
    skills[skill] * 2 + (latest.includes(skill) ? 1 : 0);
  const best = Math.max(...free.map(nearness));
  const near = free.filter((each) => nearness(each) === best);
  const met = near[Math.floor(random() * near.length)];
  return met ? { character: met.id, closeness: 0, stage: 'met' } : null;
}
