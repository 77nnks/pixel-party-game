import type { Place } from '../life-catalog/script.ts';
import {
  type Dream,
  type LifeCatalog,
  type Skill,
  type Skills,
  SKILLS,
} from '../life-catalog/types.ts';
import type { Milestone } from '../shared/types.ts';

/** 夢に枝分かれする年齢。 */
export const BRANCHING = 18;
/** ほかの方向の夢を選べる、得意の段階。 */
const TALENT = 2;
/** 子どもの間に進める段階と、夢の段階。 */
const CHILD_STAGES = 2;
export const STAGES = 4;

/** だれにでも見える進路。夢は18歳から決まる。仕様035。 */
export interface LifePath {
  readonly skill: Skill;
  readonly dream: string | null;
  /** 進んだ段階。0から4。 */
  readonly stage: number;
  /** いちばん上まで進んだ後に、成功した回数。 */
  readonly encores: number;
}

type Paths = Pick<LifeCatalog, 'directions' | 'dreams'>;

export const dreamOf = (
  path: LifePath | null,
  { dreams }: Pick<LifeCatalog, 'dreams'>,
): Dream | undefined => dreams.find(({ id }) => id === path?.dream);

/** 選べる進路。子どもは方向、18歳からは夢。 */
export function pathOptions(
  { path, skills }: { readonly path: LifePath | null; readonly skills: Skills },
  age: Milestone,
  { dreams }: Pick<LifeCatalog, 'dreams'>,
): readonly string[] {
  if (age < BRANCHING) return SKILLS;
  return dreams
    .filter(
      ({ id, skill }) =>
        id === path?.dream || skill === path?.skill || skills[skill] >= TALENT,
    )
    .map(({ id }) => id);
}

/** 今の進路を、選べるものの1つとして表す。18歳で夢を選ぶ前は、null。 */
export const currentChoice = (
  path: LifePath | null,
  age: Milestone,
): string | null => (age < BRANCHING ? path?.skill : path?.dream) ?? null;

/** 進路を決める。18歳より後に夢を変えると、段階が1つ下がる。 */
export function headFor(
  path: LifePath | null,
  goal: string,
  age: Milestone,
  { dreams }: Pick<LifeCatalog, 'dreams'>,
): LifePath {
  if (path && currentChoice(path, age) === goal) return path;
  const stage = path?.stage ?? 0;
  const dream = dreams.find(({ id }) => id === goal);
  const skill = dream?.skill ?? SKILLS.find((each) => each === goal);
  if (!skill) throw new RangeError(`進路がありません: ${goal}`);
  return {
    skill,
    dream: dream?.id ?? null,
    stage: path?.dream ? Math.max(0, stage - 1) : stage,
    encores: 0,
  };
}

/** 今の年齢で、いちばん上まで進んだか。 */
export const isAtTop = ({ dream, stage }: LifePath): boolean =>
  stage >= (dream === null ? CHILD_STAGES : STAGES);

/** 進路と段階に合う目的地と、そこで挑む試練。いちばん上まで進むと、2つの場所を行き来する。 */
export function challengeOf(
  path: LifePath,
  catalog: Paths,
): { readonly place: Place; readonly trial: string } {
  const { skill, stage, encores } = path;
  const steps = [
    catalog.directions.find((each) => each.skill === skill),
    dreamOf(path, catalog),
  ].flatMap((each) =>
    each
      ? each.places.map((place, i) => ({ place, trial: each.trials[i] ?? '' }))
      : [],
  );
  const at = isAtTop(path) ? steps.length - 2 + (encores % 2) : stage;
  const step = steps[at];
  if (!step) throw new RangeError(`目的地がありません: ${skill} ${stage}`);
  return step;
}

export const destinationOf = (path: LifePath, catalog: Paths): Place =>
  challengeOf(path, catalog).place;

/** 試練に成功する。いちばん上なら、段階はそのままで、次の目的地へ移る。 */
export const advance = (path: LifePath): LifePath =>
  isAtTop(path)
    ? { ...path, encores: path.encores + 1 }
    : { ...path, stage: path.stage + 1 };
