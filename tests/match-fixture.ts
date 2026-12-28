import type {
  Choice,
  Family,
  LifeCatalog,
  LifeGoal,
  LifeLength,
  LifePillar,
  LifePillars,
  Path,
  Scene,
} from '../src/domain/life-catalog/types.ts';
import { choose, chooseGoal, startMatch } from '../src/domain/match/match.ts';
import type {
  MatchContext,
  MatchState,
} from '../src/domain/match/match-state.ts';
import { type Milestone, MILESTONES } from '../src/domain/shared/types.ts';

/** テスト用の小さな人生カタログ。文章の良し悪しは確かめない。 */
const path = (label: string, more: Partial<Path> = {}): Path => ({
  label,
  hints: ['いつもどおり'],
  grows: [],
  aftermaths: [{ tone: 'soso', text: `${label}の後`, pillars: {} }],
  ...more,
});

export const choice = (id: string, more: Partial<Choice> = {}): Choice => ({
  id,
  ...path(id),
  ...more,
});

export const claimChoice = choice('進学', {
  memory: '進学した',
  claim: { otherwise: path('働きながら学ぶ', { memory: '働いた' }) },
});

export const troubleChoice = (id = '困る', pillar: LifePillar = 'work') =>
  choice(id, {
    aftermaths: [
      {
        tone: 'bad',
        text: '店が苦しい',
        pillars: {},
        trouble: { text: '店が苦しい', pillar },
      },
    ],
  });

export const familyScene = (
  milestone: Milestone,
  choices: readonly Choice[] = [
    claimChoice,
    choice('就職'),
    choice('ゆずる', { yields: true }),
    troubleChoice(),
  ],
): Scene => ({
  id: `家族${milestone}`,
  milestone,
  title: '家族の場面',
  text: '家族の場面',
  family: true,
  choices,
});

export const plainScene = (
  id: string,
  milestone: Milestone,
  more: Partial<Scene> = {},
): Scene => ({
  id,
  milestone,
  title: id,
  text: id,
  choices: [choice('はい'), choice('いいえ')],
  ...more,
});

const goal = (id: string, pillar: LifePillar): LifeGoal => ({
  id,
  name: id,
  description: id,
  pillar,
  pillarLevel: { short: 6, normal: 7, long: 8 },
  skill: 'craft',
  skillLevel: { short: 2, normal: 3, long: 5 },
});

const family: Family = {
  id: 'パン屋',
  name: 'パン屋',
  introduction: '商店街のパン屋',
  startingSkills: {},
  support: { 18: 1 },
};

export const catalogOf = (
  scenes: readonly Scene[],
  support: Family['support'] = { 18: 1 },
): LifeCatalog => ({
  families: [{ ...family, support }],
  goals: [
    goal('自分の店を持つ', 'work'),
    goal('家族を支え続ける', 'love'),
    goal('好きなことを続ける', 'freeTime'),
    goal('世界で活躍する', 'work'),
  ],
  scenes,
});

/** どの節目にも、4人が「じっくり」遊べるだけの場面を置く。 */
export const fullScenes = MILESTONES.flatMap((milestone) =>
  Array.from({ length: 16 }, (_, i) =>
    plainScene(`${milestone}歳の場面${i}`, milestone),
  ),
);

/** 18歳だけが家族の場面で、ほかはふつうの場面。 */
export const defaultCatalog = catalogOf([
  familyScene(18),
  familyScene(45),
  ...fullScenes,
]);

export const contextOf = (
  catalog: LifeCatalog = defaultCatalog,
  random = () => 0,
): MatchContext => ({ catalog, random });

export const NAMES = ['あき', 'はる', 'なつ', 'ふゆ'];

export const begin = (
  count = 3,
  context = contextOf(),
  lifeLength: LifeLength = 'short',
): MatchState =>
  startMatch(
    {
      lifeLength,
      siblings: NAMES.slice(0, count).map((name) => ({ id: name, name })),
    },
    context,
  );

export const chooseGoals = (
  state: MatchState,
  context = contextOf(),
): MatchState =>
  state.siblings.reduce(
    (next, { id, goalCandidates }) =>
      chooseGoal(next, id, goalCandidates[0] ?? '', context),
    state,
  );

export const ageOf = (state: MatchState) => MILESTONES[state.milestoneIndex];

/** 全員がふつうの選択をしながら、指定の年齢まで進める。 */
export const advanceTo = (
  state: MatchState,
  age: Milestone,
  context = contextOf(),
): MatchState => {
  let next =
    state.phase.kind === 'choosingGoals' ? chooseGoals(state, context) : state;
  while (ageOf(next) !== age) next = chooseAll(next, {}, context);
  return next;
};

/** 指定した人はその選択を、ほかの人はふつうの選択をする。 */
export const chooseAll = (
  state: MatchState,
  choices: Readonly<Record<string, string>>,
  context = contextOf(),
): MatchState =>
  state.siblings.reduce((next, { id }) => {
    const phase = state.phase;
    if (phase.kind !== 'choosing') throw new Error(phase.kind);
    const plain = phase.scenes[id]?.startsWith('家族') ? '就職' : 'はい';
    return choose(next, id, choices[id] ?? plain, context);
  }, state);

export const withPillars = (
  state: MatchState,
  id: string,
  pillars: Partial<LifePillars>,
): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id
      ? { ...sibling, pillars: { ...sibling.pillars, ...pillars } }
      : sibling,
  ),
});

export const find = (state: MatchState, id: string) => {
  const sibling = state.siblings.find((candidate) => candidate.id === id);
  if (!sibling) throw new Error(id);
  return sibling;
};
