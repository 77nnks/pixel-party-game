import {
  type LifeGoal,
  type LifeLength,
  type LifePillars,
  SKILLS,
  type Skill,
  type Skills,
} from '../life-catalog/types.ts';
import {
  type Milestone,
  MILESTONES,
  type Random,
  type Ranking,
  type SiblingId,
} from '../shared/types.ts';
import { changePillar } from './happiness.ts';
import { askableSiblings, recoverByOutsider, settleRequest } from './help.ts';
import {
  type Answer,
  type Gratitude,
  type LifeRecord,
  type MatchContext,
  type MatchState,
  type PhaseOf,
  type Reconsideration,
  RuleViolation,
  type Sibling,
  type Trouble,
} from './match-state.ts';
import {
  dealScenes,
  findChoice,
  findScene,
  isAvailable,
  pick,
  pickAftermath,
} from './scenes.ts';

/** 1つの節目に届く場面の数。仕様002。 */
const SCENES_PER_MILESTONE = { short: 1, normal: 2, long: 4 } as const;
const GOAL_CANDIDATES = 3;
/** 始めの柱の段階（仮）。 */
const STARTING_LEVEL = 2;
/** 全員がゆずり合ったときに、きょうだい仲が深まる量（仮）。 */
const MUTUAL_YIELD = 1;

export interface MatchSetup {
  readonly lifeLength: LifeLength;
  readonly siblings: readonly {
    readonly id: SiblingId;
    readonly name: string;
  }[];
}

export const milestoneOf = (state: MatchState): Milestone => {
  const milestone = MILESTONES[state.milestoneIndex];
  if (milestone === undefined) throw new RuleViolation('節目がありません');
  return milestone;
};

const shuffle = <T>(items: readonly T[], random: Random): T[] => {
  const rest = [...items];
  const shuffled: T[] = [];
  while (rest.length > 0) {
    const [item] = rest.splice(Math.floor(random() * rest.length), 1);
    if (item !== undefined) shuffled.push(item);
  }
  return shuffled;
};

/** 中心になる柱がすべて違う候補を選ぶ。 */
const pickGoals = (goals: readonly LifeGoal[], random: Random): string[] => {
  const picked: LifeGoal[] = [];
  for (const goal of shuffle(goals, random)) {
    if (picked.length === GOAL_CANDIDATES) break;
    if (!picked.some(({ pillar }) => pillar === goal.pillar)) picked.push(goal);
  }
  return picked.map(({ id }) => id);
};

const STARTING_PILLARS: LifePillars = {
  work: STARTING_LEVEL,
  money: STARTING_LEVEL,
  love: STARTING_LEVEL,
  siblings: STARTING_LEVEL,
  freeTime: STARTING_LEVEL,
};

export function startMatch(
  setup: MatchSetup,
  { catalog, random }: MatchContext,
): MatchState {
  const count = setup.siblings.length;
  if (count < 2 || count > 4) {
    throw new RuleViolation('きょうだいは2人から4人です');
  }
  const family = pick(catalog.families, random);
  const skills = Object.fromEntries(
    SKILLS.map((skill) => [skill, family.startingSkills[skill] ?? 0]),
  ) as Skills;

  return {
    lifeLength: setup.lifeLength,
    familyId: family.id,
    siblings: setup.siblings.map(({ id, name }) => ({
      id,
      name,
      goalCandidates: pickGoals(catalog.goals, random),
      goalId: null,
      skills,
      pillars: STARTING_PILLARS,
      memories: [],
    })),
    milestoneIndex: 0,
    round: 0,
    support: 0,
    gratitudes: [],
    dealtScenes: [],
    records: [],
    phase: { kind: 'choosingGoals' },
  };
}

const siblingOf = (state: MatchState, id: SiblingId): Sibling => {
  const sibling = state.siblings.find((candidate) => candidate.id === id);
  if (!sibling) throw new RuleViolation(`きょうだいがいません: ${id}`);
  return sibling;
};

function phaseOf<K extends MatchState['phase']['kind']>(
  state: MatchState,
  kind: K,
): PhaseOf<K> {
  if (state.phase.kind !== kind) {
    throw new RuleViolation(`今はできません: ${state.phase.kind}`);
  }
  return state.phase as PhaseOf<K>;
}

const once = (answers: object, id: SiblingId) => {
  if (Object.hasOwn(answers, id)) throw new RuleViolation('もう決めています');
};

export function chooseGoal(
  state: MatchState,
  id: SiblingId,
  goalId: string,
  context: MatchContext,
): MatchState {
  phaseOf(state, 'choosingGoals');
  const sibling = siblingOf(state, id);
  if (sibling.goalId) throw new RuleViolation('もう決めています');
  if (!sibling.goalCandidates.includes(goalId)) {
    throw new RuleViolation('候補にない目標です');
  }
  const siblings = state.siblings.map((other) =>
    other.id === id ? { ...other, goalId } : other,
  );
  const next = { ...state, siblings };
  return siblings.every((other) => other.goalId)
    ? enterMilestone(next, 0, context)
    : next;
}

function enterMilestone(
  state: MatchState,
  milestoneIndex: number,
  context: MatchContext,
): MatchState {
  const milestone = MILESTONES[milestoneIndex];
  if (milestone === undefined) return { ...state, phase: { kind: 'finished' } };

  const family = context.catalog.families.find(
    ({ id }) => id === state.familyId,
  );
  const support = state.support + (family?.support[milestone] ?? 0);
  return deal({ ...state, milestoneIndex, round: 0, support }, context);
}

function deal(
  state: MatchState,
  { catalog, random }: MatchContext,
): MatchState {
  const scenes = dealScenes(
    catalog,
    milestoneOf(state),
    state.siblings,
    state.dealtScenes,
    state.records,
    random,
  );
  return {
    ...state,
    dealtScenes: [...new Set([...state.dealtScenes, ...Object.values(scenes)])],
    phase: { kind: 'choosing', scenes, choices: {} },
  };
}

function nextRound(state: MatchState, context: MatchContext): MatchState {
  const round = state.round + 1;
  return round < SCENES_PER_MILESTONE[state.lifeLength]
    ? deal({ ...state, round }, context)
    : enterMilestone(state, state.milestoneIndex + 1, context);
}

type SceneRound = Pick<PhaseOf<'choosing'>, 'scenes' | 'choices'>;

const chosen = (
  { catalog }: MatchContext,
  { scenes, choices }: SceneRound,
  id: SiblingId,
) => {
  const scene = findScene(catalog, scenes[id] ?? '');
  return { scene, choice: findChoice(scene, choices[id] ?? '') };
};

export function choose(
  state: MatchState,
  id: SiblingId,
  choiceId: string,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'choosing');
  const sibling = siblingOf(state, id);
  once(phase.choices, id);
  const round = {
    scenes: phase.scenes,
    choices: { ...phase.choices, [id]: choiceId },
  };
  if (!isAvailable(chosen(context, round, id).choice, sibling, state.support)) {
    throw new RuleViolation('今は選べない道です');
  }
  if (state.siblings.some((other) => !Object.hasOwn(round.choices, other.id))) {
    return { ...state, phase: { kind: 'choosing', ...round } };
  }

  const claimants = state.siblings
    .map((other) => other.id)
    .filter((other) => chosen(context, round, other).choice.claim);
  return claimants.length > state.support
    ? {
        ...state,
        phase: { kind: 'reconsidering', ...round, claimants, answers: {} },
      }
    : reflect(state, round, claimants, [], context);
}

export function reconsider(
  state: MatchState,
  id: SiblingId,
  answer: Reconsideration,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'reconsidering');
  if (!phase.claimants.includes(id)) {
    throw new RuleViolation('家の力を望んでいません');
  }
  once(phase.answers, id);
  const answers = { ...phase.answers, [id]: answer };
  if (phase.claimants.some((other) => !Object.hasOwn(answers, other))) {
    return { ...state, phase: { ...phase, answers } };
  }

  const { scenes, choices, claimants } = phase;
  const contenders = claimants.filter((other) => answers[other] === 'compete');
  if (contenders.length > state.support) {
    return {
      ...state,
      phase: { kind: 'showdown', scenes, choices, claimants, contenders },
    };
  }
  const yielders = claimants.filter((other) => answers[other] === 'yield');
  return reflect(state, { scenes, choices }, contenders, yielders, context);
}

/** ミニゲームの順位を受け取り、上位から家の力を使う。 */
export function settleShowdown(
  state: MatchState,
  ranking: Ranking,
  context: MatchContext,
): MatchState {
  const { scenes, choices, claimants, contenders } = phaseOf(state, 'showdown');
  if (
    ranking.length !== contenders.length ||
    contenders.some((id) => !ranking.includes(id))
  ) {
    throw new RuleViolation('勝負した人の順位ではありません');
  }
  return reflect(
    state,
    { scenes, choices },
    ranking.slice(0, state.support),
    claimants.filter((id) => !contenders.includes(id)),
    context,
  );
}

const grow = (skills: Skills, grown: readonly Skill[]): Skills =>
  grown.reduce((all, skill) => ({ ...all, [skill]: all[skill] + 1 }), skills);

/** 公開した選択を、全員の人生に反映する。 */
function reflect(
  state: MatchState,
  round: SceneRound,
  users: readonly SiblingId[],
  reconsidered: readonly SiblingId[],
  context: MatchContext,
): MatchState {
  const milestone = milestoneOf(state);
  const yielders = state.siblings
    .map(({ id }) => id)
    .filter(
      (id) =>
        reconsidered.includes(id) || chosen(context, round, id).choice.yields,
    );
  const mutual = users.length === 0 ? reconsidered : [];
  const yielded = users.length > 0 || mutual.length > 0;
  const troubles: Record<SiblingId, Trouble> = {};
  const records: LifeRecord[] = [];

  const siblings = state.siblings.map((sibling): Sibling => {
    const { id } = sibling;
    const { scene, choice } = chosen(context, round, id);
    const missed = choice.claim !== undefined && !users.includes(id);
    const path = missed && choice.claim ? choice.claim.otherwise : choice;
    const aftermath = pickAftermath(path, sibling, context.random);

    if (yielders.includes(id) && yielded) {
      records.push({ milestone, sibling: id, type: 'yielded', to: users });
    }
    records.push({
      milestone,
      sibling: id,
      type: 'chose',
      sceneId: scene.id,
      choiceId: choice.id,
      path: path.label,
      tone: aftermath.tone,
      text: aftermath.text,
      support: missed ? 'missed' : choice.claim ? 'used' : 'none',
    });
    if (aftermath.trouble) troubles[id] = aftermath.trouble;

    let pillars = sibling.pillars;
    for (const [pillar, amount] of Object.entries(aftermath.pillars)) {
      pillars = changePillar(pillars, pillar as keyof LifePillars, amount);
    }
    if (mutual.includes(id)) {
      pillars = changePillar(pillars, 'siblings', MUTUAL_YIELD);
    }
    return {
      ...sibling,
      pillars,
      skills: grow(sibling.skills, path.grows),
      memories: path.memory
        ? [...sibling.memories, path.memory]
        : sibling.memories,
    };
  });

  const gratitudes = users.flatMap((receiver) =>
    yielders.map((giver): Gratitude => ({
      giver,
      receiver,
      milestone,
      status: 'open',
    })),
  );
  const next: MatchState = {
    ...state,
    siblings,
    support: state.support - users.length,
    gratitudes: [...state.gratitudes, ...gratitudes],
    records: [...state.records, ...records],
  };
  if (Object.keys(troubles).length === 0) return nextRound(next, context);

  // 頼める人がいなければ、だれにも頼らないときと同じになる。
  const asked = Object.fromEntries(
    Object.keys(troubles)
      .filter(
        (id) =>
          askableSiblings(id, siblings, Object.keys(troubles), next.gratitudes)
            .length === 0,
      )
      .map((id) => [id, null]),
  );
  return deliverRequests(next, troubles, asked, context);
}

/** だれに頼むか、だれにも頼らないか（null）を決める。 */
export function askForHelp(
  state: MatchState,
  id: SiblingId,
  to: SiblingId | null,
  context: MatchContext,
): MatchState {
  const { troubles, asked } = phaseOf(state, 'askingHelp');
  if (!Object.hasOwn(troubles, id)) throw new RuleViolation('困っていません');
  once(asked, id);
  const askable = askableSiblings(
    id,
    state.siblings,
    Object.keys(troubles),
    state.gratitudes,
  );
  if (to !== null && !askable.includes(to)) {
    throw new RuleViolation('この相手には頼めません');
  }
  return deliverRequests(state, troubles, { ...asked, [id]: to }, context);
}

function deliverRequests(
  state: MatchState,
  troubles: Readonly<Record<SiblingId, Trouble>>,
  asked: Readonly<Record<SiblingId, SiblingId | null>>,
  context: MatchContext,
): MatchState {
  if (Object.keys(troubles).some((id) => !Object.hasOwn(asked, id))) {
    return { ...state, phase: { kind: 'askingHelp', troubles, asked } };
  }
  let next = state;
  for (const [id, trouble] of Object.entries(troubles)) {
    if (asked[id] === null) {
      next = {
        ...next,
        ...recoverByOutsider(next, milestoneOf(next), id, trouble),
      };
    }
  }
  const requests = Object.entries(asked).flatMap(([from, to]) =>
    to === null ? [] : [{ from, to }],
  );
  return requests.length === 0
    ? nextRound(next, context)
    : { ...next, phase: { kind: 'answeringHelp', troubles, requests } };
}

/** 頼みが届いた人が、あと何回助けられるか。 */
export const helpsLeft = (state: MatchState, id: SiblingId): number => {
  const { requests } = phaseOf(state, 'answeringHelp');
  const promised = requests.filter(
    ({ to, answer }) => to === id && answer === 'help',
  ).length;
  const { money, freeTime } = siblingOf(state, id).pillars;
  return money + freeTime - promised;
};

/** 全員が答え終えるまで、答えは公開しない。 */
export function answerRequest(
  state: MatchState,
  id: SiblingId,
  from: SiblingId,
  answer: Answer,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'answeringHelp');
  const target = phase.requests.find(
    (request) => request.to === id && request.from === from,
  );
  if (!target) throw new RuleViolation('頼まれていません');
  if (target.answer) throw new RuleViolation('もう決めています');
  if (answer === 'help' && helpsLeft(state, id) <= 0) {
    throw new RuleViolation('助ける余裕がありません');
  }
  const forced =
    answer === 'refuse' && helpsLeft(state, id) <= 0
      ? { forced: true as const }
      : {};
  const requests = phase.requests.map((request) =>
    request === target ? { ...request, answer, ...forced } : request,
  );
  if (requests.some((request) => !request.answer)) {
    return { ...state, phase: { ...phase, requests } };
  }

  let next = state;
  for (const request of requests) {
    const trouble = phase.troubles[request.from];
    if (!trouble) throw new RuleViolation('困っていません');
    next = {
      ...next,
      ...settleRequest(next, milestoneOf(next), request, trouble),
    };
  }
  return nextRound(next, context);
}
