import { lifeCatalog } from '../src/domain/life-catalog/catalog.ts';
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
import {
  choose,
  chooseFocus,
  chooseGoal,
  go,
  love,
  read,
  startMatch,
  submitScore,
} from '../src/domain/match/match.ts';
import { HOME, neighborsOf, SQUARES } from '../src/domain/match/board.ts';
import { viewFor } from '../src/domain/match/view.ts';
import { awaited } from '../src/domain/minigame/contest.ts';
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
  characters: lifeCatalog.characters,
  // 流れを確かめるテストに、大事件が混ざらないようにする。
  upheavals: [],
  // 四択の流れを確かめやすいように、出来事と家族のマスだけにする。
  town: {
    squares: [
      'family',
      ...Array.from({ length: SQUARES - 1 }, () => 'event' as const),
    ],
    instead: { 'living-room': 'rest' },
    turns: { short: 1, normal: 2, long: 4 },
  },
  happenings: lifeCatalog.happenings,
});

/** どの節目にも、4人が「じっくり」遊べるだけの場面を置く。 */
export const fullScenes = MILESTONES.flatMap((milestone) =>
  Array.from({ length: 16 }, (_, i) =>
    plainScene(`${milestone}歳の場面${i}`, milestone),
  ),
);

/** 5歳、18歳、45歳の最初は家族の場面で、ほかはふつうの場面。 */
export const defaultCatalog = catalogOf([
  familyScene(5, [choice('はい'), choice('いいえ'), choice('就職')]),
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
): MatchState => setOut(chooseGoalsOnly(state, context), context);

/** 目標だけを選び、今年がんばることは、まだ選ばない。 */
export const chooseGoalsOnly = (
  state: MatchState,
  context = contextOf(),
): MatchState =>
  state.siblings.reduce(
    (next, { id, goalCandidates }) =>
      chooseGoal(next, id, goalCandidates[0] ?? '', context),
    state,
  );

/** 番の人を、止まりたいマスの隣に立たせて、1が出たことにする。だれとも会わない。 */
export const besideSquare = (state: MatchState, square: number): MatchState => {
  const { phase } = state;
  if (phase.kind !== 'choosingSpot') throw new Error(phase.kind);
  return {
    ...state,
    squares: {
      ...state.squares,
      [phase.sibling]: neighborsOf(square)[0] ?? HOME,
    },
    phase: {
      ...phase,
      spots: phase.spots.map((spot) => ({ ...spot, meets: [] })),
      roll: 1,
    },
  };
};

/** 今年がんばることと行き先を、どれかに決めて、出来事が始まるところまで進める。 */
export const setOut = (
  state: MatchState,
  context = contextOf(),
): MatchState => {
  let next = state;
  for (;;) {
    const { phase } = next;
    if (phase.kind === 'choosingFocus') {
      for (const { id, focus } of next.siblings) {
        if (Object.hasOwn(phase.focuses, id)) continue;
        const pillar = focus === 'freeTime' ? 'money' : 'freeTime';
        next = chooseFocus(next, id, pillar, context);
      }
    } else if (phase.kind === 'choosingSpot') {
      const { sibling } = phase;
      const family = phase.spots.find(({ kind }) => kind === 'family');
      const spot = family ?? phase.spots.find(({ kind }) => kind === 'event');
      if (!spot) throw new Error('出来事のマスがありません');
      // 家族の出来事は、全員の1回分の番として数える。
      if (family) {
        next = { ...next, upcoming: [], turnRounds: next.turnRounds - 1 };
      }
      next = go(besideSquare(next, spot.square), sibling, spot.square, context);
    } else return next;
  }
};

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

/** 恋の場面では全員が仲を深め、家族の行事は並び順のとおりの順位で終える。 */
export const finishEvent = (
  state: MatchState,
  context = contextOf(),
): MatchState => {
  let next = state;
  while (next.phase.kind === 'romance') {
    const { choices } = next.phase;
    const id = next.siblings.find((each) => !(each.id in choices))?.id ?? '';
    next = love(next, id, 'deepen', context);
  }
  while (next.phase.kind === 'familyEvent') {
    const [id = ''] = awaited(next.phase.contest);
    const place = state.siblings.findIndex((sibling) => sibling.id === id);
    next = submitScore(next, id, -place, context);
  }
  return setOut(next, context);
};

/** 番を見ている人が、だれも読まない。 */
export const skipReads = (
  state: MatchState,
  context = contextOf(),
): MatchState =>
  state.siblings.reduce(
    (next, { id }) =>
      next.phase.kind === 'choosing' &&
      viewFor(next, id).task.kind === 'read' &&
      Object.keys(next.phase.choices).length > 0
        ? read(next, id, null, context)
        : next,
    state,
  );

/** 1人が選び、番を見ている人は読まずに進める。 */
export const chooseUnread: typeof choose = (state, id, choiceId, context) =>
  setOut(skipReads(choose(state, id, choiceId, context), context), context);

/**
 * 1つの場面を、全員が選び終えるまで進める。1人ずつの場面では、番の順に選ぶ。
 * 指定した人はその選択を、ほかの人はふつうの選択をする。
 */
export const chooseAll = (
  state: MatchState,
  choices: Readonly<Record<string, string>>,
  context = contextOf(),
): MatchState => {
  let next = state;
  for (let i = 0; i < state.siblings.length; i += 1) {
    const { phase } = next;
    if (phase.kind !== 'choosing') throw new Error(phase.kind);
    const [id = '', scene = ''] =
      Object.entries(phase.scenes).find(
        ([key]) => !Object.hasOwn(phase.choices, key),
      ) ?? [];
    const plain = scene.startsWith('家族') ? '就職' : 'はい';
    next = skipReads(choose(next, id, choices[id] ?? plain, context), context);
    next = finishEvent(next, context);
  }
  return next;
};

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
