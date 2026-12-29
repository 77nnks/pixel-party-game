import {
  type Character,
  LIFE_PILLARS,
  type LifeCatalog,
  type LifeGoal,
  type LifeLength,
  type LifePillar,
  type LifePillars,
  SKILLS,
  type Skill,
  type Skills,
} from '../life-catalog/types.ts';
import {
  awaited,
  type Contest,
  record,
  startContest,
} from '../minigame/contest.ts';
import { chooseTopic } from '../minigame/topics.ts';
import {
  type Milestone,
  MILESTONES,
  type Random,
  type Ranking,
  type SiblingId,
} from '../shared/types.ts';
import {
  answerConfessions,
  type Bond,
  compatibility,
  encounter,
  LOVE_REWARDS,
  type LoveChoice,
  loveOptions,
  prospectOf,
  ROMANCE,
} from '../romance/bond.ts';
import { centralPillar, GAMBLES, TURN, turn } from './gamble.ts';
import { changePillar } from './happiness.ts';
import { askableSiblings, recoverByOutsider, settleRequest } from './help.ts';
import {
  type Answer,
  type GambleChance,
  type Gratitude,
  type LastMatch,
  type LifeRecord,
  type MatchContext,
  type MatchState,
  type Occasion,
  type PhaseOf,
  type Reconsideration,
  RuleViolation,
  type Sibling,
  type Trouble,
  type Turn,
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
/** 家族の行事がある節目（仮）。回数は仕様009。 */
const FAMILY_EVENTS: Readonly<Record<LifeLength, readonly Milestone[]>> = {
  short: [10, 65],
  normal: [10, 30, 65],
  long: [5, 10, 30, 65],
};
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
  /** 直前の対戦。同じ家族と、同じ場面が続かないようにする。 */
  readonly previous?: LastMatch | undefined;
}

/** 次の対戦に伝えること。 */
export const lastMatchOf = (state: MatchState): LastMatch => ({
  familyId: state.familyId,
  scenes: state.dealtScenes,
});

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
  const { previous } = setup;
  const others = catalog.families.filter(({ id }) => id !== previous?.familyId);
  const family = pick(others.length > 0 ? others : catalog.families, random);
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
      gamblesLeft: GAMBLES,
      bond: null,
      pastLoves: [],
    })),
    milestoneIndex: 0,
    round: 0,
    upcoming: [],
    turnRounds: 0,
    support: 0,
    gratitudes: [],
    dealtScenes: [],
    seenBefore: previous?.scenes ?? [],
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

/** 次の場面を届ける。届ける場面がなくなったら、節目を終える。 */
function deal(state: MatchState, context: MatchContext): MatchState {
  const { catalog, random } = context;
  const scenes = dealScenes(catalog, milestoneOf(state), state, random);
  if (!scenes) return finishScenes(state, context);
  const dealt = {
    ...state,
    dealtScenes: [...new Set([...state.dealtScenes, ...Object.values(scenes)])],
  };
  const shared = Object.values(scenes).some(
    (id) => findScene(catalog, id).family,
  );
  if (shared) {
    return { ...dealt, phase: { kind: 'choosing', scenes, choices: {} } };
  }

  const first = state.turnRounds % state.siblings.length;
  const upcoming = [
    ...state.siblings.slice(first),
    ...state.siblings.slice(0, first),
  ].map(({ id }): Turn => ({ sibling: id, sceneId: scenes[id] ?? '' }));
  return startTurn({ ...dealt, turnRounds: state.turnRounds + 1, upcoming });
}

const startTurn = (state: MatchState): MatchState => {
  const [turn, ...upcoming] = state.upcoming;
  if (!turn) throw new RuleViolation('次の番がありません');
  const scenes = { [turn.sibling]: turn.sceneId };
  return {
    ...state,
    upcoming,
    phase: { kind: 'choosing', scenes, choices: {} },
  };
};

/** 次の人の番へ進む。いなければ、次の場面か、次の節目へ進む。 */
function proceed(state: MatchState, context: MatchContext): MatchState {
  if (state.upcoming.length > 0) return startTurn(state);
  const round = state.round + 1;
  return round < SCENES_PER_MILESTONE[state.lifeLength]
    ? deal({ ...state, round }, context)
    : finishScenes(state, context);
}

const finishScenes = (state: MatchState, context: MatchContext): MatchState =>
  ROMANCE.includes(milestoneOf(state))
    ? startRomance(state, context)
    : endMilestone(state, context);

const endMilestone = (state: MatchState, context: MatchContext): MatchState =>
  FAMILY_EVENTS[state.lifeLength].includes(milestoneOf(state))
    ? holdFamilyEvent(state, context)
    : enterMilestone(state, state.milestoneIndex + 1, context);

/** 縁のない人に、だれかの恋人ではない人との出会いを届ける。 */
const meet = (state: MatchState, context: MatchContext): MatchState =>
  state.siblings.reduce((next, { id }) => {
    const sibling = siblingOf(next, id);
    if (sibling.bond) return next;
    const taken = next.siblings.flatMap(({ bond }) =>
      bond && bond.stage !== 'met' ? [bond.character] : [],
    );
    const last = next.records.findLast(
      (each) => each.type === 'chose' && each.sibling === id,
    );
    const latest =
      last?.type === 'chose'
        ? findChoice(findScene(context.catalog, last.sceneId), last.choiceId)
            .grows
        : [];
    const bond = encounter(
      context.catalog,
      sibling,
      latest,
      taken,
      context.random,
    );
    return changeSibling(next, id, (lived) => ({ ...lived, bond }));
  }, state);

const startRomance = (state: MatchState, context: MatchContext): MatchState => {
  const next = meet(state, context);
  // 出会える人が残っていない人は、選ぶことがない。
  return next.siblings.every(({ bond }) => !bond)
    ? endMilestone(next, context)
    : { ...next, phase: { kind: 'romance', choices: {} } };
};

const lovers = ({ siblings }: MatchState) =>
  siblings.filter(({ bond }) => bond).map(({ id }) => id);

/** 応援できる、告白する人。 */
export const confessorsFor = (
  choices: Readonly<Record<SiblingId, LoveChoice>>,
  id: SiblingId,
): SiblingId[] =>
  Object.keys(choices).filter(
    (other) => other !== id && choices[other] === 'confess',
  );

/** 恋の場面で、することを選ぶ。全員が選ぶまで、だれにも見せない。 */
export function love(
  state: MatchState,
  id: SiblingId,
  choice: LoveChoice,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'romance');
  const { bond } = siblingOf(state, id);
  once(phase.choices, id);
  if (!bond || !loveOptions(bond, milestoneOf(state)).includes(choice)) {
    throw new RuleViolation('今は選べません');
  }
  const choices = { ...phase.choices, [id]: choice };
  if (lovers(state).some((other) => !Object.hasOwn(choices, other))) {
    return { ...state, phase: { ...phase, choices } };
  }
  return Object.values(choices).includes('confess')
    ? { ...state, phase: { kind: 'cheeringLove', choices, cheers: {} } }
    : resolveLove(state, choices, {}, context);
}

/** 告白する人を応援するか、見守る（null）かを決める。 */
export function cheerLove(
  state: MatchState,
  id: SiblingId,
  target: SiblingId | null,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'cheeringLove');
  siblingOf(state, id);
  once(phase.cheers, id);
  const canCheer = (other: SiblingId) => confessorsFor(phase.choices, other);
  if (target !== null && !canCheer(id).includes(target)) {
    throw new RuleViolation('応援する相手がいません');
  }
  const cheers = { ...phase.cheers, [id]: target };
  const waiting = state.siblings.some(
    (other) =>
      canCheer(other.id).length > 0 && !Object.hasOwn(cheers, other.id),
  );
  return waiting
    ? { ...state, phase: { ...phase, cheers } }
    : resolveLove(state, phase.choices, cheers, context);
}

/** 告白の見込み。応援が付くと上がる。 */
export const loveProspect = (
  { id, bond }: Pick<Sibling, 'id' | 'bond'>,
  records: readonly LifeRecord[],
  { characters }: Pick<LifeCatalog, 'characters'>,
  cheers = 0,
): number => {
  const character = characters.find((each) => each.id === bond?.character);
  if (!bond || !character) return 0;
  const choices = records.flatMap((each) =>
    each.type === 'chose' && each.sibling === id ? [each] : [],
  );
  return prospectOf(compatibility(character, choices), bond.closeness, cheers);
};

function resolveLove(
  state: MatchState,
  choices: Readonly<Record<SiblingId, LoveChoice>>,
  cheers: Readonly<Record<SiblingId, SiblingId | null>>,
  context: MatchContext,
): MatchState {
  const cheeredBy = (id: SiblingId) =>
    Object.keys(cheers).filter((other) => cheers[other] === id);
  const characterOf = (id: SiblingId) =>
    context.catalog.characters.find(
      (each) => each.id === siblingOf(state, id).bond?.character,
    );
  const confessors = Object.keys(choices).filter(
    (id) => choices[id] === 'confess',
  );
  const chosenOnes = [
    ...new Set(confessors.map((id) => characterOf(id)?.id)),
  ].map((character) =>
    answerConfessions(
      confessors
        .filter((id) => characterOf(id)?.id === character)
        .map((id) => ({
          sibling: id,
          prospect: loveProspect(
            siblingOf(state, id),
            state.records,
            context.catalog,
            cheeredBy(id).length,
          ),
        })),
      context.random,
    ),
  );

  let next = state;
  for (const { id, bond } of state.siblings) {
    const choice = choices[id];
    const character = characterOf(id);
    if (!choice || !bond || !character) continue;
    const refused = choice === 'confess' && !chosenOnes.includes(id);
    const supporters = cheeredBy(id);
    next = changeSibling(next, id, (sibling) => ({
      ...sibling,
      bond: refused ? null : changeBond(bond, choice),
      pastLoves:
        refused || choice === 'friends'
          ? [...sibling.pastLoves, bond.character]
          : sibling.pastLoves,
      memories: refused
        ? [...new Set([...sibling.memories, HEARTBREAK])]
        : sibling.memories,
      pillars: addPillars(sibling.pillars, refused ? {} : LOVE_REWARDS[choice]),
    }));
    // 応援した人とされた人の、きょうだい仲が深まる。
    for (const helper of supporters) {
      for (const each of [id, helper]) {
        next = changeSibling(next, each, (sibling) => ({
          ...sibling,
          pillars: addPillars(sibling.pillars, { siblings: 1 }),
        }));
      }
    }
    next = {
      ...next,
      records: [
        ...next.records,
        {
          milestone: milestoneOf(state),
          sibling: id,
          type: 'loved',
          character: character.id,
          choice,
          ...(refused ? { refused } : {}),
          cheeredBy: supporters,
          text: loveText(character, choice, refused),
        },
      ],
    };
  }
  // 好きだった人に恋人ができたら、別の出会いを届ける。
  const taken = next.siblings.flatMap(({ bond }) =>
    bond && bond.stage !== 'met' ? [bond.character] : [],
  );
  const freed: MatchState = {
    ...next,
    siblings: next.siblings.map((sibling) =>
      sibling.bond?.stage === 'met' && taken.includes(sibling.bond.character)
        ? {
            ...sibling,
            bond: null,
            pastLoves: [...sibling.pastLoves, sibling.bond.character],
          }
        : sibling,
    ),
  };
  return endMilestone(meet(freed, context), context);
}

/** かなわなかった恋の思い出。後の場面につながる。 */
export const HEARTBREAK = 'かなわなかった恋';

const changeBond = (bond: Bond, choice: LoveChoice): Bond | null => {
  switch (choice) {
    case 'deepen':
      return { ...bond, closeness: bond.closeness + 1 };
    case 'confess':
      return { ...bond, stage: 'lover' };
    case 'marry':
      return { ...bond, stage: 'married' };
    case 'friends':
      return null;
    default:
      return bond;
  }
};

const loveText = (
  character: Character,
  choice: LoveChoice,
  refused: boolean,
): string => {
  const { name } = character;
  switch (choice) {
    case 'deepen':
      return character.deepen;
    case 'confess':
      return refused ? character.no : character.yes;
    case 'marry':
      return character.marry;
    case 'friends':
      return `${name}とは、なんでも話せる友達になった。`;
    case 'together':
      return `${name}と、なんでもない一日をゆっくり過ごした。`;
    case 'gather':
      return `${name}と一緒に、きょうだいを食事に呼んだ。`;
    case 'own':
      return `${name}は「いってらっしゃい」と、送り出してくれた。`;
  }
};

const addPillars = (
  pillars: LifePillars,
  changes: Partial<LifePillars>,
): LifePillars =>
  Object.entries(changes).reduce(
    (all, [pillar, amount]) =>
      changePillar(all, pillar as keyof LifePillars, amount),
    pillars,
  );

/** 年齢に合う題材から、まだ出ていないものを先に選ぶ。 */
const contestOf = (
  state: MatchState,
  players: readonly SiblingId[],
  { random }: MatchContext,
): Contest => {
  const played = state.records.flatMap((each) =>
    each.type === 'contested' ? [each.topic] : [],
  );
  const { name } = chooseTopic(milestoneOf(state), played, random);
  return startContest(name, players);
};

const holdFamilyEvent = (
  state: MatchState,
  context: MatchContext,
): MatchState => {
  const everyone = state.siblings.map(({ id }) => id);
  const contest = contestOf(state, everyone, context);
  return { ...state, phase: { kind: 'familyEvent', contest } };
};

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
  if (!Object.hasOwn(phase.scenes, id)) {
    throw new RuleViolation('ほかの人の番です');
  }
  once(phase.choices, id);
  const round = {
    scenes: phase.scenes,
    choices: { ...phase.choices, [id]: choiceId },
  };
  if (!isAvailable(chosen(context, round, id).choice, sibling, state.support)) {
    throw new RuleViolation('今は選べない道です');
  }
  const members = state.siblings
    .map((other) => other.id)
    .filter((other) => Object.hasOwn(phase.scenes, other));
  if (members.some((other) => !Object.hasOwn(round.choices, other))) {
    return { ...state, phase: { kind: 'choosing', ...round } };
  }

  const claimants = members.filter(
    (other) => chosen(context, round, other).choice.claim,
  );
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
      phase: {
        kind: 'showdown',
        scenes,
        choices,
        claimants,
        contenders,
        contest: contestOf(state, contenders, context),
      },
    };
  }
  const yielders = claimants.filter((other) => answers[other] === 'yield');
  return reflect(state, { scenes, choices }, contenders, yielders, context);
}

/** ミニゲームの記録を1人分受け取る。順位が決まると、続きへ進む。 */
export function submitScore(
  state: MatchState,
  id: SiblingId,
  score: number,
  context: MatchContext,
): MatchState {
  const { phase } = state;
  if (phase.kind !== 'showdown' && phase.kind !== 'familyEvent') {
    throw new RuleViolation(`今はできません: ${phase.kind}`);
  }
  if (!awaited(phase.contest).includes(id)) {
    throw new RuleViolation('今は、記録を出す番ではありません');
  }
  const { contest, ranking } = record(phase.contest, id, score, context.random);
  if (!ranking) return { ...state, phase: { ...phase, contest } };

  const occasion: Occasion = phase.kind === 'showdown' ? 'showdown' : 'family';
  const next: MatchState = {
    ...state,
    records: [
      ...state.records,
      {
        milestone: milestoneOf(state),
        sibling: ranking[0] ?? id,
        type: 'contested',
        occasion,
        topic: contest.topic,
        ranking: ranking.map((each) => ({
          id: each,
          score: contest.scores[each] ?? 0,
        })),
      },
    ],
  };
  return phase.kind === 'showdown'
    ? settleShowdown(next, ranking, context)
    : enterMilestone(
        rewardFamilyEvent(next, ranking),
        state.milestoneIndex + 1,
        context,
      );
}

/** 1位はきょうだい仲と自分の時間、間の人は自分の時間が伸びる（仮）。最下位も失わない。 */
export const eventReward = (
  place: number,
  players: number,
  age: Milestone,
): Partial<LifePillars> => {
  // 最後の行事は、逆転の機会になるように大きくする。
  const step = age === 65 ? 3 : 1;
  if (place === 0) return { siblings: step, freeTime: step };
  return place < players - 1 ? { freeTime: step } : {};
};

const rewardFamilyEvent = (state: MatchState, ranking: Ranking): MatchState =>
  ranking.reduce(
    (next, id, place) =>
      changeSibling(next, id, (sibling) => ({
        ...sibling,
        pillars: addPillars(
          sibling.pillars,
          eventReward(place, ranking.length, milestoneOf(state)),
        ),
      })),
    state,
  );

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

/** 動いた柱と、その量。 */
const movedPillars = (
  before: LifePillars,
  after: LifePillars,
): Partial<Record<LifePillar, number>> =>
  Object.fromEntries(
    LIFE_PILLARS.filter((pillar) => after[pillar] !== before[pillar]).map(
      (pillar) => [pillar, after[pillar] - before[pillar]],
    ),
  );

const grow = (skills: Skills, grown: readonly Skill[]): Skills =>
  grown.reduce((all, skill) => ({ ...all, [skill]: all[skill] + 1 }), skills);

/** 公開した選択を、選んだ人の人生に反映する。 */
function reflect(
  state: MatchState,
  round: SceneRound,
  users: readonly SiblingId[],
  reconsidered: readonly SiblingId[],
  context: MatchContext,
): MatchState {
  const milestone = milestoneOf(state);
  const members = state.siblings
    .map(({ id }) => id)
    .filter((id) => Object.hasOwn(round.scenes, id));
  const mutual = users.length === 0 ? reconsidered : [];
  const yielders = members.filter(
    (id) =>
      mutual.includes(id) ||
      (users.length > 0 &&
        (reconsidered.includes(id) ||
          chosen(context, round, id).choice.yields)),
  );
  // ゆずった人の次に、そのおかげで使えた人が続くように並べる。仕様012。
  const order =
    yielders.length > 0
      ? [...new Set([...yielders, ...users, ...members])]
      : members;

  let next: MatchState = {
    ...state,
    support: state.support - users.length,
    gratitudes: [
      ...state.gratitudes,
      ...users.flatMap((receiver) =>
        yielders.map((giver): Gratitude => ({
          giver,
          receiver,
          milestone,
          status: 'open',
        })),
      ),
    ],
  };
  const troubles: Record<SiblingId, Trouble> = {};
  const chances: GambleChance[] = [];
  for (const id of order) {
    const { scene, choice } = chosen(context, round, id);
    const missed = choice.claim !== undefined && !users.includes(id);
    const path = missed && choice.claim ? choice.claim.otherwise : choice;
    const sibling = siblingOf(state, id);
    const aftermath = pickAftermath(path, sibling, context.random);
    if (aftermath.trouble) troubles[id] = aftermath.trouble;
    if (sibling.gamblesLeft > 0) {
      chances.push({
        sibling: id,
        sceneId: scene.id,
        pillar: centralPillar(path, aftermath),
        skill: path.helpfulSkill ? sibling.skills[path.helpfulSkill] : 0,
      });
    }
    const pillars = Object.entries({
      ...aftermath.pillars,
      ...(mutual.includes(id) && {
        siblings: (aftermath.pillars.siblings ?? 0) + MUTUAL_YIELD,
      }),
    }).reduce(
      (all, [pillar, amount]) =>
        changePillar(all, pillar as keyof LifePillars, amount),
      sibling.pillars,
    );
    next = {
      ...changeSibling(next, id, (lived) => ({
        ...lived,
        pillars,
        skills: grow(lived.skills, path.grows),
        memories: path.memory
          ? [...lived.memories, path.memory]
          : lived.memories,
      })),
      records: [
        ...next.records,
        ...(yielders.includes(id)
          ? [{ milestone, sibling: id, type: 'yielded' as const, to: users }]
          : []),
        {
          milestone,
          sibling: id,
          type: 'chose',
          sceneId: scene.id,
          choiceId: choice.id,
          path: path.label,
          tone: aftermath.tone,
          text: aftermath.text,
          support: missed ? 'missed' : choice.claim ? 'used' : 'none',
          changes: {
            pillars: movedPillars(sibling.pillars, pillars),
            skills: [...new Set(path.grows)],
          },
        },
      ],
    };
  }
  return offerGamble(next, chances, troubles, context);
}

const changeSibling = (
  state: MatchState,
  id: SiblingId,
  change: (sibling: Sibling) => Sibling,
): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id ? change(sibling) : sibling,
  ),
});

/** 結果が出た人から順に、賭けるかを聞く。全員が終わると、困りごとへ進む。 */
function offerGamble(
  state: MatchState,
  [first, ...rest]: readonly GambleChance[],
  troubles: Readonly<Record<SiblingId, Trouble>>,
  context: MatchContext,
): MatchState {
  return first
    ? {
        ...state,
        phase: {
          kind: 'gambling',
          chances: [first, ...rest],
          cheers: null,
          troubles,
        },
      }
    : faceTroubles(state, troubles, context);
}

/** 自分の結果を、受け入れるか、賭けるかを決める。 */
export function decideGamble(
  state: MatchState,
  id: SiblingId,
  gambles: boolean,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'gambling');
  const [chance, ...rest] = phase.chances;
  if (chance.sibling !== id) {
    throw new RuleViolation('今は、ほかの人の結果です');
  }
  if (phase.cheers) throw new RuleViolation('もう決めています');
  return gambles
    ? { ...state, phase: { ...phase, cheers: {} } }
    : offerGamble(state, rest, phase.troubles, context);
}

/** 賭けた人を応援するかを決める。全員が決めると、好転か悪化かが出る。 */
export function decideCheer(
  state: MatchState,
  id: SiblingId,
  cheers: boolean,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'gambling');
  const [{ sibling: gambler, sceneId, pillar, skill }, ...rest] = phase.chances;
  if (!phase.cheers || id === gambler) {
    throw new RuleViolation('応援する相手がいません');
  }
  siblingOf(state, id);
  once(phase.cheers, id);
  const answers = { ...phase.cheers, [id]: cheers };
  const others = state.siblings
    .map((other) => other.id)
    .filter((other) => other !== gambler);
  if (others.some((other) => !Object.hasOwn(answers, other))) {
    return { ...state, phase: { ...phase, cheers: answers } };
  }

  const cheeredBy = others.filter((other) => answers[other]);
  const turned = turn(skill, cheeredBy.length, context.random());
  const settled = turned === 'better' && Object.hasOwn(phase.troubles, gambler);
  const next = changeSibling(state, gambler, (sibling) => ({
    ...sibling,
    pillars: changePillar(sibling.pillars, pillar, TURN[turned]),
    gamblesLeft: sibling.gamblesLeft - 1,
  }));
  return offerGamble(
    {
      ...next,
      records: [
        ...next.records,
        {
          milestone: milestoneOf(state),
          sibling: gambler,
          type: 'gambled',
          sceneId,
          pillar,
          turned,
          cheeredBy,
          ...(settled ? { settled } : {}),
        },
      ],
    },
    rest,
    settled
      ? Object.fromEntries(
          Object.entries(phase.troubles).filter(([other]) => other !== gambler),
        )
      : phase.troubles,
    context,
  );
}

function faceTroubles(
  state: MatchState,
  troubles: Readonly<Record<SiblingId, Trouble>>,
  context: MatchContext,
): MatchState {
  const troubled = Object.keys(troubles);
  if (troubled.length === 0) return proceed(state, context);

  // 頼める人がいなければ、だれにも頼らないときと同じになる。
  const asked = Object.fromEntries(
    troubled
      .filter(
        (id) =>
          askableSiblings(id, state.siblings, troubled, state.gratitudes)
            .length === 0,
      )
      .map((id) => [id, null]),
  );
  return deliverRequests(state, troubles, asked, context);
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
    ? proceed(next, context)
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
  return proceed(next, context);
}
